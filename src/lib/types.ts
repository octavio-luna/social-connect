export type Channel = 'WhatsApp' | 'Facebook' | 'Instagram' | 'Email';
export type Status = 'open' | 'pending' | 'closed';

export type Message = {
  id: string;
  content: string;
  timestamp: any; // Can be a Date object or a Firestore Timestamp
  sender: 'customer' | string; // customer or agent name
  type: 'message' | 'internal';
  status?: 'sent' | 'delivered' | 'read';
};

export type Conversation = {
  id: string;
  customerName: string;
  customerAvatarId: string;
  channel: Channel;
  status: Status;
  tags: string[];
  lastMessage: string;
  timestamp: any; // Can be a Date object or a Firestore Timestamp
  createdAt: any; // Can be a Date object or a Firestore Timestamp
  agentName: string;
  agentId?: string;
  customerId?: string;
  isDemo?: boolean;
  messages?: Message[];
};

export type SocialChannel = 'Facebook' | 'Instagram' | 'TikTok';

export type SocialComment = {
  id: string;
  author: string;
  authorAvatarId: string;
  text: string;
  timestamp: string;
  likes: number;
  replies: SocialComment[];
  isLiked?: boolean;
};

export type SocialPost = {
  id: string;
  channel: SocialChannel;
  accountName: string;
  accountAvatarId: string;
  timestamp: string;
  content: string;
  imageUrlId?: string;
  stats: {
    likes: string;
    comments: number;
  };
  comments: SocialComment[];
};

export type AgentStatus = 'activo' | 'desactivado' | 'lunch' | 'break1' | 'break2' | 'personal_time';

export type ActivityLog = {
    timestamp: any;
    activity: string;
};

export type Schedule = {
    days: string[];
    startTime: string;
    endTime: string;
};

export type Punctuality = {
    status: 'on-time' | 'late' | 'off-day' | 'pending-action';
    loginDiffMinutes?: number;
};

export type Agent = {
    id: string;
    name: string;
    email: string;
    role: 'admin' | 'developer_demo' | 'usuario_normal';
    accountStatus?: 'active' | 'inactive';
    status?: AgentStatus;
    statusSince?: any;
    activityHistory?: ActivityLog[];
    schedule?: Schedule;
    punctuality?: Punctuality;
};

export type Customer = {
    id: string;
    name: string;
    email: string;
    plan: 'BASIC' | 'GROWTH' | 'PRO';
    extraAgents?: number;
    totalCreditsAvailable?: number;
    totalCreditsMonthly?: number;
    waCapMonthly?: number;
    waCreditsUsedMonth?: number;
    demoModeEnabled?: boolean;
    // from settings page
    avatarId?: string;
    notificationSound?: string;
    chatColors?: any;
    integrations?: any;
    paymentMethod?: any;
    billingAddress?: any;
};

export type UsageEvent = {
  id?: string;
  customerId: string;
  agentId?: string;
  channel: Channel;
  creditsDeducted: number;
  direction: 'in' | 'out';
  timestamp: any;
};

export type PendingInvite = {
    id: string;
    email: string;
    companyId: string;
    companyName: string;
    role: 'agent';
    createdAt: any;
}

export type CannedResponse = {
  id: string;
  title: string;
  content: string;
};

export type BillingAddon = {
  id: string;
  orgId: string; // customerId
  type: 'credits' | 'wa_boost' | 'agent';
  description: string;
  amountUSD: number;
  creditsAdded?: number;
  waCapAdded?: number;
  agentsAdded?: number;
  creditsUsedFromAddon?: number; // For future use
  purchaseDate: number; // timestamp
  refundableUntil: number; // timestamp
  status: 'active' | 'refunded' | 'locked';
};
