import { Router } from "express";
import { sendMessage } from "../controllers/messagesController";

const messageRouter = Router();

messageRouter.post("/api/messages", sendMessage);

export default messageRouter;
const router = Router();

router.post("/api/messages", sendMessage);

export default router;
