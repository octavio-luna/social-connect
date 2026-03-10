/* eslint-disable camelcase */

/**
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.createExtension("pgcrypto", { ifNotExists: true });

  pgm.createType("enterprise_status", ["active", "suspended"]);
  pgm.createType("enterprise_user_role", ["owner", "admin", "agent"]);
  pgm.createType("channel_type", ["whatsapp", "facebook", "instagram"]);
  pgm.createType("channel_connection_status", ["connected", "disconnected", "expired"]);
  pgm.createType("conversation_status", ["open", "pending", "closed"]);
  pgm.createType("message_direction", ["inbound", "outbound"]);
  pgm.createType("message_sender_kind", ["contact", "agent", "system"]);
  pgm.createType("comment_event_type", ["created", "edited", "deleted", "replied"]);
  pgm.createType("webhook_processing_status", ["pending", "processed", "failed"]);

  pgm.createTable("enterprises", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    slug: {
      type: "text",
      unique: true,
      notNull: true,
    },
    name: {
      type: "text",
      notNull: true,
    },
    status: {
      type: "enterprise_status",
      notNull: true,
      default: "active",
    },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
  });

  pgm.createTable("enterprise_users", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    enterprise_id: {
      type: "uuid",
      notNull: true,
      references: "enterprises",
      onDelete: "CASCADE",
    },
    auth_user_id: {
      type: "text",
      notNull: true,
    },
    email: {
      type: "text",
      notNull: true,
    },
    display_name: {
      type: "text",
    },
    role: {
      type: "enterprise_user_role",
      notNull: true,
      default: "agent",
    },
    is_active: {
      type: "boolean",
      notNull: true,
      default: true,
    },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
  });

  pgm.addConstraint("enterprise_users", "enterprise_users_unique_auth_per_enterprise", {
    unique: ["enterprise_id", "auth_user_id"],
  });

  pgm.createTable("channel_connections", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    enterprise_id: {
      type: "uuid",
      notNull: true,
      references: "enterprises",
      onDelete: "CASCADE",
    },
    channel: {
      type: "channel_type",
      notNull: true,
    },
    provider_account_id: {
      type: "text",
      notNull: true,
    },
    provider_page_id: {
      type: "text",
    },
    display_name: {
      type: "text",
    },
    status: {
      type: "channel_connection_status",
      notNull: true,
      default: "connected",
    },
    metadata: {
      type: "jsonb",
      notNull: true,
      default: pgm.func("'{}'::jsonb"),
    },
    connected_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    disconnected_at: {
      type: "timestamptz",
    },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
  });

  pgm.addConstraint("channel_connections", "channel_connections_unique_provider_per_enterprise", {
    unique: ["enterprise_id", "channel", "provider_account_id"],
  });

  pgm.createTable("credential_secrets", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    enterprise_id: {
      type: "uuid",
      notNull: true,
      references: "enterprises",
      onDelete: "CASCADE",
    },
    channel_connection_id: {
      type: "uuid",
      notNull: true,
      references: "channel_connections",
      onDelete: "CASCADE",
      unique: true,
    },
    access_token_ciphertext: {
      type: "text",
      notNull: true,
    },
    refresh_token_ciphertext: {
      type: "text",
    },
    encryption_key_id: {
      type: "text",
      notNull: true,
    },
    token_expires_at: {
      type: "timestamptz",
    },
    last_rotated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
  });

  pgm.createTable("contacts", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    enterprise_id: {
      type: "uuid",
      notNull: true,
      references: "enterprises",
      onDelete: "CASCADE",
    },
    channel: {
      type: "channel_type",
      notNull: true,
    },
    external_user_id: {
      type: "text",
      notNull: true,
    },
    display_name: {
      type: "text",
    },
    username: {
      type: "text",
    },
    profile_image_url: {
      type: "text",
    },
    metadata: {
      type: "jsonb",
      notNull: true,
      default: pgm.func("'{}'::jsonb"),
    },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
  });

  pgm.addConstraint("contacts", "contacts_unique_external_per_enterprise", {
    unique: ["enterprise_id", "channel", "external_user_id"],
  });

  pgm.createTable("conversations", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    enterprise_id: {
      type: "uuid",
      notNull: true,
      references: "enterprises",
      onDelete: "CASCADE",
    },
    channel_connection_id: {
      type: "uuid",
      references: "channel_connections",
      onDelete: "SET NULL",
    },
    contact_id: {
      type: "uuid",
      notNull: true,
      references: "contacts",
      onDelete: "CASCADE",
    },
    assigned_user_id: {
      type: "uuid",
      references: "enterprise_users",
      onDelete: "SET NULL",
    },
    status: {
      type: "conversation_status",
      notNull: true,
      default: "open",
    },
    subject: {
      type: "text",
    },
    last_message_at: {
      type: "timestamptz",
    },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
  });

  pgm.createTable("messages", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    enterprise_id: {
      type: "uuid",
      notNull: true,
      references: "enterprises",
      onDelete: "CASCADE",
    },
    conversation_id: {
      type: "uuid",
      notNull: true,
      references: "conversations",
      onDelete: "CASCADE",
    },
    channel_connection_id: {
      type: "uuid",
      references: "channel_connections",
      onDelete: "SET NULL",
    },
    direction: {
      type: "message_direction",
      notNull: true,
    },
    sender_kind: {
      type: "message_sender_kind",
      notNull: true,
    },
    sender_id: {
      type: "text",
      notNull: true,
    },
    content: {
      type: "text",
      notNull: true,
    },
    external_message_id: {
      type: "text",
    },
    sent_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    raw_payload: {
      type: "jsonb",
      notNull: true,
      default: pgm.func("'{}'::jsonb"),
    },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
  });

  pgm.createTable("comment_events", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    enterprise_id: {
      type: "uuid",
      notNull: true,
      references: "enterprises",
      onDelete: "CASCADE",
    },
    channel_connection_id: {
      type: "uuid",
      references: "channel_connections",
      onDelete: "SET NULL",
    },
    external_comment_id: {
      type: "text",
      notNull: true,
    },
    external_parent_comment_id: {
      type: "text",
    },
    external_media_id: {
      type: "text",
    },
    author_external_id: {
      type: "text",
    },
    body: {
      type: "text",
    },
    event_type: {
      type: "comment_event_type",
      notNull: true,
    },
    event_ts: {
      type: "timestamptz",
      notNull: true,
    },
    raw_payload: {
      type: "jsonb",
      notNull: true,
      default: pgm.func("'{}'::jsonb"),
    },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
  });

  pgm.createTable("webhook_events", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    enterprise_id: {
      type: "uuid",
      references: "enterprises",
      onDelete: "SET NULL",
    },
    channel: {
      type: "channel_type",
      notNull: true,
    },
    delivery_id: {
      type: "text",
    },
    event_type: {
      type: "text",
      notNull: true,
    },
    payload: {
      type: "jsonb",
      notNull: true,
    },
    processing_status: {
      type: "webhook_processing_status",
      notNull: true,
      default: "pending",
    },
    error_text: {
      type: "text",
    },
    received_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    processed_at: {
      type: "timestamptz",
    },
  });

  pgm.createIndex("enterprise_users", ["enterprise_id", "role"]);
  pgm.createIndex("channel_connections", ["enterprise_id", "channel", "status"]);
  pgm.createIndex("contacts", ["enterprise_id", "channel"]);
  pgm.createIndex("conversations", ["enterprise_id", "status", "last_message_at"], {
    name: "conversations_enterprise_status_last_message_idx",
  });
  pgm.createIndex("messages", ["enterprise_id", "conversation_id", "sent_at"], {
    name: "messages_enterprise_conversation_sent_at_idx",
  });
  pgm.createIndex("messages", ["enterprise_id", "external_message_id"], {
    name: "messages_unique_external_message_idx",
    unique: true,
    where: "external_message_id is not null",
  });
  pgm.createIndex("comment_events", ["enterprise_id", "external_comment_id", "event_ts"], {
    name: "comment_events_enterprise_external_comment_event_ts_idx",
  });
  pgm.createIndex("webhook_events", ["channel", "processing_status", "received_at"], {
    name: "webhook_events_channel_status_received_at_idx",
  });
  pgm.createIndex("webhook_events", ["channel", "delivery_id"], {
    name: "webhook_events_unique_delivery_idx",
    unique: true,
    where: "delivery_id is not null",
  });

  pgm.sql(`
    CREATE OR REPLACE FUNCTION set_updated_at()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = NOW();
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  `);

  pgm.sql(`
    CREATE TRIGGER set_updated_at_enterprises
      BEFORE UPDATE ON enterprises
      FOR EACH ROW
      EXECUTE FUNCTION set_updated_at();

    CREATE TRIGGER set_updated_at_enterprise_users
      BEFORE UPDATE ON enterprise_users
      FOR EACH ROW
      EXECUTE FUNCTION set_updated_at();

    CREATE TRIGGER set_updated_at_channel_connections
      BEFORE UPDATE ON channel_connections
      FOR EACH ROW
      EXECUTE FUNCTION set_updated_at();

    CREATE TRIGGER set_updated_at_credential_secrets
      BEFORE UPDATE ON credential_secrets
      FOR EACH ROW
      EXECUTE FUNCTION set_updated_at();

    CREATE TRIGGER set_updated_at_contacts
      BEFORE UPDATE ON contacts
      FOR EACH ROW
      EXECUTE FUNCTION set_updated_at();

    CREATE TRIGGER set_updated_at_conversations
      BEFORE UPDATE ON conversations
      FOR EACH ROW
      EXECUTE FUNCTION set_updated_at();
  `);
};

/**
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.down = (pgm) => {
  pgm.sql(`
    DROP TRIGGER IF EXISTS set_updated_at_conversations ON conversations;
    DROP TRIGGER IF EXISTS set_updated_at_contacts ON contacts;
    DROP TRIGGER IF EXISTS set_updated_at_credential_secrets ON credential_secrets;
    DROP TRIGGER IF EXISTS set_updated_at_channel_connections ON channel_connections;
    DROP TRIGGER IF EXISTS set_updated_at_enterprise_users ON enterprise_users;
    DROP TRIGGER IF EXISTS set_updated_at_enterprises ON enterprises;
  `);

  pgm.sql("DROP FUNCTION IF EXISTS set_updated_at;");

  pgm.dropTable("webhook_events");
  pgm.dropTable("comment_events");
  pgm.dropTable("messages");
  pgm.dropTable("conversations");
  pgm.dropTable("contacts");
  pgm.dropTable("credential_secrets");
  pgm.dropTable("channel_connections");
  pgm.dropTable("enterprise_users");
  pgm.dropTable("enterprises");

  pgm.dropType("webhook_processing_status");
  pgm.dropType("comment_event_type");
  pgm.dropType("message_sender_kind");
  pgm.dropType("message_direction");
  pgm.dropType("conversation_status");
  pgm.dropType("channel_connection_status");
  pgm.dropType("channel_type");
  pgm.dropType("enterprise_user_role");
  pgm.dropType("enterprise_status");
};