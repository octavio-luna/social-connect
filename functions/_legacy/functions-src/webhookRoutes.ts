import { Router } from "express";
import { receiveWebhook, verifyWebhook } from "../controllers/webhookController";

const webhookRouter = Router();

webhookRouter.get("/webhook", verifyWebhook);
webhookRouter.post("/webhook", receiveWebhook);

export default webhookRouter;
const router = Router();

router.get("/webhook", verifyWebhook);
router.post("/webhook", receiveWebhook);

export default router;
