/**
 * @fileoverview Cloud Functions for Social Connect.
 *
 * This file contains all the backend logic for the application, including:
 * - Credit management (consumption).
 * - Add-on purchases and cancellations.
 * - Stripe integration for payments and subscriptions.
 * - Monthly scheduled tasks for credit renewal.
 * - Owner-level administrative functions.
 */

// For local development with .env file
import * as dotenv from "dotenv";
dotenv.config();

import * as admin from "firebase-admin";
import * as functions from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import Stripe from "stripe";


// Initialize Firebase Admin SDK
admin.initializeApp();
const db = admin.firestore();

// Initialize Stripe SDK
// In production, STRIPE_API_KEY is a secret. In local dev, it's in .env
if (!process.env.STRIPE_API_KEY) {
  // Allow emulator to run without secrets, but log a warning.
  if (process.env.FUNCTIONS_EMULATOR !== 'true') {
    throw new Error("STRIPE_API_KEY is not set.");
  }
  functions.logger.warn("STRIPE_API_KEY is not set. Stripe functionality will be limited in emulator.");
}

// The API version is fixed to ensure consistency.
const stripe = new Stripe(process.env.STRIPE_API_KEY || 'sk_test_placeholder', {
  apiVersion: "2024-04-10",
});


const CREDIT_COSTS: Record<string, number> = {
  "WhatsApp": 1,
  "Facebook": 0.5,
  "Instagram": 0.5,
  "Email": 0.5,
  "default": 0.5,
};

const ADDON_PRICES: Record<string, Record<string, number>> = {
  agent: { "1": 20 }, // Price per agent
  credits: { "500": 12, "1000": 20, "3000": 49 },
  wa_boost: { "500": 12, "1000": 20 },
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Validates that the caller is authenticated and has the 'owner' role.
 * Throws HttpsError if validation fails.
 * @param {functions.CallableContext} context - The context of the callable function.
 */
const ensureOwner = (context: functions.CallableContext) => {
  if (!context.auth) {
    throw new functions.HttpsError(
      "unauthenticated",
      "The function must be called while authenticated."
    );
  }
  if (context.auth.token.role !== 'owner') {
    throw new functions.HttpsError(
      "permission-denied",
      "This function can only be called by an owner."
    );
  }
};


/**
 * Logs an administrative action to the audit trail.
 * @param {functions.CallableContext} context - The context of the callable function.
 * @param {string} action - A description of the action performed.
 * @param {string | null} targetUid - The UID of the user the action was performed on.
 * @param {object} details - Additional details about the action.
 */
const logAdminAction = async (context: functions.CallableContext | null, action: string, targetUid: string | null, details: object = {}) => {
  if (!context?.auth) return;

  const logEntry = {
    action,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    performedBy: context.auth.uid,
    performedByEmail: context.auth.token.email,
    targetUid: targetUid,
    details,
  };

  await db.collection("admin_audit_logs").add(logEntry);
};


// ============================================================================
// PHASE 1: CORE BUSINESS LOGIC
// ============================================================================

/**
 * [Callable Function] Consumes credits for an interaction.
 */
export const consumeCredit = functions.onCall(
  async (data, context) => {
    // 1. Authentication & Input Validation
    if (!context.auth) {
      throw new functions.HttpsError(
        "unauthenticated",
        "The function must be called while authenticated."
      );
    }
    const agentId = context.auth.uid;
    const {channel} = data;
    if (!channel || !["WhatsApp", "Facebook", "Instagram", "Email"].includes(channel)) {
      throw new functions.HttpsError(
        "invalid-argument",
        "A valid 'channel' must be provided."
      );
    }

    functions.logger.log(`Attempting to consume credit for agent ${agentId}`, { data });

    try {
      // 2. Get Agent's customerId
      const userProfileSnap = await db.collection("users").doc(agentId).get();
      if (!userProfileSnap.exists) {
        throw new functions.HttpsError(
          "not-found", "User profile not found."
        );
      }
      const customerId = userProfileSnap.data()?.customerId;
      if (!customerId) {
        throw new functions.HttpsError(
          "failed-precondition", "User is not associated with a customer account."
        );
      }

      const customerRef = db.collection("customers").doc(customerId);
      const cost = CREDIT_COSTS[channel] || CREDIT_COSTS.default;

      // 3. Atomic Transaction
      const result = await db.runTransaction(async (transaction) => {
        const customerSnap = await transaction.get(customerRef);
        if (!customerSnap.exists) {
          throw new functions.HttpsError(
            "not-found", `Customer account '${customerId}' not found.`
          );
        }

        const customerData = customerSnap.data()!;
        const currentCredits = customerData.totalCreditsAvailable || 0;
        const currentWaUsed = customerData.waCreditsUsedMonth || 0;
        const waCap = customerData.waCapMonthly || 0;

        // Validation within the transaction
        if (currentCredits < cost) {
          throw new functions.HttpsError(
            "failed-precondition", "Créditos totales insuficientes."
          );
        }

        const updates: {[key: string]: admin.firestore.FieldValue} = {
          totalCreditsAvailable: admin.firestore.FieldValue.increment(-cost),
        };

        if (channel === "WhatsApp") {
          if (currentWaUsed + cost > waCap) {
            throw new functions.HttpsError(
              "failed-precondition", "Límite de créditos para WhatsApp alcanzado."
            );
          }
          updates.waCreditsUsedMonth = admin.firestore.FieldValue.increment(cost);
        }

        transaction.update(customerRef, updates);
        return {
          totalCreditsAvailable: currentCredits - cost,
          waCreditsUsedMonth: channel === "WhatsApp" ?
            currentWaUsed + cost : currentWaUsed,
        };
      });


      // 4. Log the event (fire-and-forget after successful transaction)
      const creditEventRef = customerRef.collection("creditEvents").doc();
      await creditEventRef.set({
        channel,
        agentId,
        delta: -cost,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        source: "consumeCredit",
      });

      functions.logger.log(`Successfully consumed ${cost} credit(s) for channel ${channel} from customer ${customerId}.`);
      return {ok: true, newBalances: result};
    } catch (error) {
       functions.logger.error(
        `Error consuming credit for agent ${agentId} on customer.`,
        { error, data }
      );
      if (error instanceof functions.HttpsError) {
        throw error;
      }
      throw new functions.HttpsError(
        "internal", "An unexpected error occurred while consuming credit."
      );
    }
  }
);


/**
 * [Callable Function] Purchases a one-time add-on (agents, credits, etc.).
 */
export const purchaseAddon = functions.onCall(
  async (data, context) => {
    if (!context.auth) {
      throw new functions.HttpsError("unauthenticated", "Authentication is required.");
    }
    const customerId = context.auth.uid;
    const { type, quantity, pack } = data;

    if (!type || (type === 'agent' && !quantity) || (type !== 'agent' && !pack)) {
        throw new functions.HttpsError("invalid-argument", "Valid 'type' and 'quantity' or 'pack' must be provided.");
    }
    
    functions.logger.log(`Attempting to purchase addon for customer ${customerId}`, { data });

    const customerRef = db.collection("customers").doc(customerId);
    const addonRef = customerRef.collection("addonPurchases").doc();

    try {
        const updates: { [key: string]: admin.firestore.FieldValue } = {};
        const addonData: any = {
            type,
            purchaseDate: admin.firestore.FieldValue.serverTimestamp(),
            status: "active",
            refundableUntil: admin.firestore.Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000),
        };

        if (type === "agent") {
            const numAgents = parseInt(quantity, 10);
            if (isNaN(numAgents) || numAgents <= 0) {
                throw new functions.HttpsError("invalid-argument", "Quantity must be a positive number.");
            }
            updates.extraAgents = admin.firestore.FieldValue.increment(numAgents);
            addonData.agentsAdded = numAgents;
            addonData.description = `${numAgents} Agente(s) Extra`;
            addonData.amountUSD = (ADDON_PRICES.agent['1'] || 20) * numAgents;
        } else if (type === "credits") {
            if (!ADDON_PRICES.credits[pack]) {
                throw new functions.HttpsError("invalid-argument", "Invalid credit pack.");
            }
            const creditsToAdd = parseInt(pack, 10);
            updates.totalCreditsAvailable = admin.firestore.FieldValue.increment(creditsToAdd);
            addonData.creditsAdded = creditsToAdd;
            addonData.description = `${creditsToAdd} Créditos Extra`;
            addonData.amountUSD = ADDON_PRICES.credits[pack];
        } else if (type === "wa_boost") {
            if (!ADDON_PRICES.wa_boost[pack]) {
                throw new functions.HttpsError("invalid-argument", "Invalid WA Boost pack.");
            }
            const boostToAdd = parseInt(pack, 10);
            updates.waCapMonthly = admin.firestore.FieldValue.increment(boostToAdd);
            addonData.waCapAdded = boostToAdd;
            addonData.description = `${boostToAdd} WA Boost`;
            addonData.amountUSD = ADDON_PRICES.wa_boost[pack];
        } else {
            throw new functions.HttpsError("invalid-argument", `Addon type '${type}' not supported.`);
        }

        await db.runTransaction(async (t) => {
            t.update(customerRef, updates);
            t.set(addonRef, addonData);
        });

        functions.logger.log(`Successfully purchased addon '${type}' for customer ${customerId}.`);
        return { ok: true, message: "Add-on purchased successfully." };
    } catch (error) {
        functions.logger.error(`Error purchasing addon for customer ${customerId}:`, { error, data });
        if (error instanceof functions.HttpsError) {
          throw error;
        }
        throw new functions.HttpsError("internal", "Could not complete addon purchase.");
    }
  }
);


/**
 * [Callable Function] Cancels a recently purchased add-on.
 */
export const cancelAddon = functions.onCall(
  async (data, context) => {
    if (!context.auth) {
      throw new functions.HttpsError(
        "unauthenticated", "The function must be called while authenticated."
      );
    }
    const customerId = context.auth.uid;
    const { addonId } = data;
    if (!addonId) {
      throw new functions.HttpsError(
        "invalid-argument", "An 'addonId' must be provided."
      );
    }
    
    functions.logger.log(`Attempting to cancel addon ${addonId} for customer ${customerId}`);

    const customerRef = db.collection("customers").doc(customerId);
    const addonRef = customerRef.collection("addonPurchases").doc(addonId);

    try {
      await db.runTransaction(async (t) => {
        const addonSnap = await t.get(addonRef);
        if (!addonSnap.exists) {
          throw new functions.HttpsError("not-found", "Add-on not found.");
        }
        const addonData = addonSnap.data()!;
        
        const refundableUntil = (addonData.refundableUntil as admin.firestore.Timestamp).toMillis();

        if (Date.now() > refundableUntil) {
          throw new functions.HttpsError(
            "failed-precondition",
            "Cannot cancel an add-on after 24 hours."
          );
        }
        if (addonData.status !== "active") {
          throw new functions.HttpsError(
            "failed-precondition",
            `Cannot cancel add-on with status: ${addonData.status}`
          );
        }

        const updates: { [key: string]: admin.firestore.FieldValue } = {};

        if (addonData.type === "agent" && addonData.agentsAdded > 0) {
            updates.extraAgents = admin.firestore.FieldValue.increment(-addonData.agentsAdded);
        } else if (addonData.type === "credits" && addonData.creditsAdded > 0) {
            updates.totalCreditsAvailable = admin.firestore.FieldValue.increment(-addonData.creditsAdded);
        } else if (addonData.type === "wa_boost" && addonData.waCapAdded > 0) {
            updates.waCapMonthly = admin.firestore.FieldValue.increment(-addonData.waCapAdded);
        }

        if (Object.keys(updates).length > 0) {
            t.update(customerRef, updates);
        }

        t.update(addonRef, {
          status: "refunded",
          refundedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      });
      functions.logger.log(`Successfully cancelled addon ${addonId} for customer ${customerId}.`);
      return {ok: true, message: "Add-on successfully cancelled and refunded."};
    } catch (error) {
      functions.logger.error(
        `Error cancelling addon ${addonId} for customer ${customerId}:`,
        { error }
      );
      if (error instanceof functions.HttpsError) {
        throw error;
      }
      throw new functions.HttpsError(
        "internal", "Could not complete addon cancellation."
      );
    }
  }
);

/**
 * Shared logic for resetting credits for all customers.
 */
async function resetMonthlyCreditsLogic() {
  functions.logger.log("Starting monthly credit reset job.");
  const customersSnapshot = await db.collection("customers").get();
  if (customersSnapshot.empty) {
    functions.logger.log("No customers found to reset.");
    return null;
  }

  const batch = db.batch();
  customersSnapshot.forEach((doc) => {
    const customer = doc.data();
    const plan = customer.plan || "GROWTH"; // Default to GROWTH if not set

    // Define plan limits
    const planCredits = {
      BASIC: {total: 1000, wa: 400},
      GROWTH: {total: 3000, wa: 1000},
      PRO: {total: 6000, wa: 2000},
    };

    const limits = planCredits[plan as keyof typeof planCredits] || planCredits.GROWTH;

    // Reset monthly counters and set available credits to the plan's monthly amount
    // This model assumes unused credits DO NOT roll over.
    batch.update(doc.ref, {
      totalCreditsAvailable: limits.total,
      waCapMonthly: limits.wa,
      waCreditsUsedMonth: 0,
    });

    // Optional: Log the reset event
    const creditEventRef = doc.ref.collection("creditEvents").doc();
    batch.set(creditEventRef, {
      delta: limits.total,
      source: "monthly_reset",
      plan: plan,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  await batch.commit();
  functions.logger.log(`Successfully reset credits for ${customersSnapshot.size} customers.`);
  return { customerCount: customersSnapshot.size };
}


/**
 * [Scheduled Function] Resets monthly credit counters for all customers.
 * Runs on the 1st of every month at midnight.
 */
export const resetMonthlyCredits = onSchedule("1 of month 00:00", resetMonthlyCreditsLogic);


// ============================================================================
// PHASE 2: STRIPE PAYMENT INTEGRATION
// ============================================================================

/**
 * [Callable Function] Creates a Stripe Checkout Session for payments/subscriptions.
 */
export const createCheckoutSession = functions.onCall(
  async (data, context) => {
    if (!context.auth) {
      throw new functions.HttpsError("unauthenticated", "Authentication is required.");
    }
    const {priceId, mode = "subscription"} = data;
    const customerId = context.auth.uid;
    const appUrl = process.env.APP_URL || "http://localhost:3000";

    if (!priceId) {
      throw new functions.HttpsError("invalid-argument", "A 'priceId' is required.");
    }
    
    functions.logger.log(`Creating Stripe session for customer ${customerId}`, { data });

    try {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [{price: priceId, quantity: 1}],
        mode,
        success_url: `${appUrl}/settings?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appUrl}/settings`,
        metadata: {
          firebaseUID: customerId,
        },
      });

      return {sessionId: session.id, sessionUrl: session.url};
    } catch (error) {
      functions.logger.error("Stripe Checkout Session creation failed:", { error, data });
      throw new functions.HttpsError("internal", "Failed to create Stripe session.");
    }
  }
);


/**
 * [HTTP Function] Webhook to handle events from Stripe.
 */
export const stripeWebhook = functions.onRequest(async (req, res) => {
  let event: Stripe.Event;
  // In prod, STRIPE_WEBHOOK_SECRET is a secret. In local dev, it's in .env
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    functions.logger.error("STRIPE_WEBHOOK_SECRET is not set.");
    res.status(500).send("Webhook secret is not configured.");
    return;
  }
  
  const signature = req.headers["stripe-signature"] as string;

  try {
    event = stripe.webhooks.constructEvent(req.rawBody, signature, webhookSecret);
  } catch (err) {
    functions.logger.error("Stripe webhook signature verification failed.", { error: err });
    res.status(400).send("Webhook Error: Invalid signature.");
    return;
  }

  const eventId = event.id;
  const eventRef = db.collection("stripeEventsProcessed").doc(eventId);

  // Idempotency: Check if we've already processed this event
  try {
    const eventSnap = await eventRef.get();
    if (eventSnap.exists) {
      functions.logger.log(`Event ${eventId} already processed.`);
      res.status(200).send(`Event ${eventId} already processed.`);
      return;
    }
  } catch (error) {
      functions.logger.error(`Error checking for existing Stripe event ${eventId}.`, {error});
      res.status(500).send("Internal server error during idempotency check.");
      return;
  }


  // Handle the event
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const firebaseUID = session.metadata?.firebaseUID;
      if (firebaseUID) {
        // Example: Fulfill the purchase (e.g., update plan)
        // const customerRef = db.collection("customers").doc(firebaseUID);
        // await customerRef.update({plan: "PRO"});
        functions.logger.log(`Checkout session completed for user: ${firebaseUID}`, { session });
      } else {
        functions.logger.warn(`Webhook received 'checkout.session.completed' but 'firebaseUID' was missing in metadata.`, { eventId });
      }
      break;
    }
    case "invoice.paid": {
      const invoice = event.data.object as Stripe.Invoice;
      // For subscriptions, metadata is on the customer, not the invoice.
      // const customer = await stripe.customers.retrieve(invoice.customer as string);
      // const firebaseUID = (customer as Stripe.Customer).metadata?.firebaseUID;
      // if (firebaseUID) {
      //   // Example: Grant credits for a subscription renewal
      //   functions.logger.log(`Invoice paid for user: ${firebaseUID}`, { invoice });
      // }
      break;
    }
    default:
      functions.logger.log(`Unhandled Stripe event type: ${event.type}`, { event });
  }

  // Record the event to prevent reprocessing
  try {
    await eventRef.set({
        type: event.type,
        receivedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  } catch (error) {
      functions.logger.error(`Failed to record processed Stripe event ${eventId}.`, {error});
      // The event was handled, but we failed to record it. This might cause a re-process.
      // We still send a 200 to Stripe to prevent retries for this successful processing.
  }

  res.status(200).send("Webhook received successfully.");
});


// ============================================================================
// OWNER CONSOLE & BOOTSTRAPPING
// ============================================================================

/**
 * [Firestore Trigger] Processes a new user document creation.
 * Sets the user's role claim, bootstrapping the first user as 'owner'.
 */
export const processNewUser = onDocumentCreated("users/{userId}", async (event) => {
    const snap = event.data;
    if (!snap) {
        functions.logger.error("User document created with no data event.");
        return;
    }

    const newUser = snap.data();
    const userId = snap.id;

    // If the user document already has a role (e.g., set by an invite flow), do nothing.
    if (newUser.role) {
        functions.logger.log(`User ${userId} created with existing role '${newUser.role}'. Skipping automatic role assignment.`);
        return;
    }

    functions.logger.log(`Processing new user document for UID: ${userId}.`);
    
    try {
        const userRecord = await admin.auth().getUser(userId);
        const userEmail = userRecord.email;

        if (userEmail === 'socialcaregt@gmail.com') {
            functions.logger.log(`Email matches owner. Assigning 'owner' role to UID: ${userId}`);
            await admin.auth().setCustomUserClaims(userId, { role: 'owner' });
            await snap.ref.update({ role: 'owner' });
            functions.logger.log(`Successfully assigned 'owner' role to ${userId}.`);
        } else {
             // For any other new user creating a company, assign 'admin' role.
            functions.logger.log(`Assigning 'admin' role to new company creator: ${userId}`);
            await admin.auth().setCustomUserClaims(userId, { role: 'admin' });
            await snap.ref.update({ role: 'admin' });
            functions.logger.log(`Successfully assigned 'admin' role to ${userId}.`);
        }
    } catch (error: any) {
        functions.logger.error(`Error in processNewUser for UID: ${userId}`, {
            code: error.code,
            message: error.message,
        });

        let errorMessage = "An internal error occurred during role assignment. Contact support.";
        if (error.code === 'permission-denied' || (error.message && (error.message.toLowerCase().includes('billing account') || error.message.toLowerCase().includes('permission')))) {
            errorMessage = "Failed to assign role. This operation requires the Firebase project to be on the Blaze (pay-as-you-go) plan. Please upgrade your project plan and try registering again.";
        }
        
        try {
            await snap.ref.update({ owner_assignment_error: errorMessage });
        } catch (writeError) {
            functions.logger.error(`Could not write assignment error to user doc ${userId}`, writeError);
        }
    }
});


/**
 * [Callable] Sets a custom role claim on a user.
 */
export const setUserRole = functions.onCall(async (data, context) => {
    ensureOwner(context);
    
    const { uid, role } = data;
    if (!uid || !['owner', 'support', 'user'].includes(role)) {
        throw new functions.HttpsError('invalid-argument', 'A valid uid and role must be provided.');
    }
    
    try {
        await admin.auth().setCustomUserClaims(uid, { role });
        await db.collection('users').doc(uid).set({ role }, { merge: true });
        
        await logAdminAction(context, "setUserRole", uid, { newRole: role });
        
        return { success: true, message: `Successfully set role "${role}" for user ${uid}` };
    } catch (error) {
        functions.logger.error(`Error setting role for user ${uid}`, { error });
        throw new functions.HttpsError('internal', 'Failed to set user role.');
    }
});

/**
 * [Callable] Disables a user account.
 */
export const disableUser = functions.onCall(async (data, context) => {
    ensureOwner(context);
    const { uid } = data;
    if (!uid) {
        throw new functions.HttpsError('invalid-argument', 'A valid uid must be provided.');
    }

    try {
        await admin.auth().updateUser(uid, { disabled: true });
        await logAdminAction(context, "disableUser", uid);
        return { success: true, message: `User ${uid} has been disabled.` };
    } catch (error) {
        functions.logger.error(`Error disabling user ${uid}`, { error });
        throw new functions.HttpsError('internal', 'Failed to disable user.');
    }
});

/**
 * [Callable] Enables a user account.
 */
export const enableUser = functions.onCall(async (data, context) => {
    ensureOwner(context);
    const { uid } = data;
    if (!uid) {
        throw new functions.HttpsError('invalid-argument', 'A valid uid must be provided.');
    }
    
    try {
        await admin.auth().updateUser(uid, { disabled: false });
        await logAdminAction(context, "enableUser", uid);
        return { success: true, message: `User ${uid} has been enabled.` };
    } catch (error) {
        functions.logger.error(`Error enabling user ${uid}`, { error });
        throw new functions.HttpsError('internal', 'Failed to enable user.');
    }
});

/**
 * [Callable] Adds a support note to a user's profile.
 */
export const addSupportNote = functions.onCall(async (data, context) => {
    ensureOwner(context);
    const { uid, note } = data;
    if (!uid || !note) {
        throw new functions.HttpsError('invalid-argument', 'A uid and note must be provided.');
    }

    try {
        const noteRef = db.collection('users').doc(uid).collection('support_notes').doc();
        await noteRef.set({
            note,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            author: context.auth?.uid,
            authorEmail: context.auth?.token.email
        });
        
        await logAdminAction(context, "addSupportNote", uid, { note });
        return { success: true, message: 'Support note added.' };
    } catch (error) {
        functions.logger.error(`Error adding support note for user ${uid}`, { error });
        throw new functions.HttpsError('internal', 'Failed to add support note.');
    }
});

/**
 * [Callable] Resets the onboarding status for a user. (Logs an event for now)
 */
export const resetOnboarding = functions.onCall(async (data, context) => {
    ensureOwner(context);
    const { uid } = data;
    if (!uid) {
        throw new functions.HttpsError('invalid-argument', 'A valid uid must be provided.');
    }
    
    // For now, this just logs the action. In a real scenario, you might update a flag in Firestore.
    await logAdminAction(context, "resetOnboarding", uid);
    
    return { success: true, message: `Onboarding reset for user ${uid}.` };
});
