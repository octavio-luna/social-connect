import type { Conversation, Status, Channel, Message } from './types';

// This data is now strongly typed to match the Conversation interface.
// This ensures that the channel and status fields use the correct literal types.
export const demoConversationsData: Conversation[] = [
  {
    id: 'demo-1',
    customerName: 'Elena Rodriguez',
    customerAvatarId: 'avatar-elena',
    channel: 'WhatsApp',
    status: 'open',
    tags: ['vip', 'soporte'],
    lastMessage: 'Hola, tengo un problema con mi pedido. ¿Podrían ayudarme?',
    timestamp: '10:42 AM',
    createdAt: new Date(Date.now() - 2 * 60 * 1000),
    agentName: 'ANA',
    isDemo: true,
    messages: [
        { id: 'm1-1', content: 'Hola, tengo un problema con mi pedido. ¿Podrían ayudarme?', timestamp: new Date(Date.now() - 3 * 60 * 1000), sender: 'Elena Rodriguez', type: 'message', status: 'read' },
        { id: 'm1-2', content: 'Claro Elena, ¿cuál es tu número de pedido?', timestamp: new Date(Date.now() - 2 * 60 * 1000), sender: 'ANA', type: 'message', status: 'delivered' },
    ]
  },
  {
    id: 'demo-2',
    customerName: 'John Smith',
    customerAvatarId: 'avatar-john-smith',
    channel: 'Facebook',
    status: 'open',
    tags: ['venta'],
    lastMessage: 'Quisiera saber más sobre el plan PRO. ¿Qué incluye?',
    timestamp: '10:35 AM',
    createdAt: new Date(Date.now() - 10 * 60 * 1000),
    agentName: 'LUIS',
    isDemo: true,
    messages: [
        { id: 'm2-1', content: 'Quisiera saber más sobre el plan PRO. ¿Qué incluye?', timestamp: new Date(Date.now() - 11 * 60 * 1000), sender: 'John Smith', type: 'message', status: 'read' },
    ]
  },
  {
    id: 'demo-3',
    customerName: 'Anika Patel',
    customerAvatarId: 'avatar-anika',
    channel: 'Instagram',
    status: 'pending',
    tags: ['seguimiento'],
    lastMessage: 'Perfecto, entonces quedo a la espera de su llamada. Gracias.',
    timestamp: 'Ayer',
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
    agentName: 'MARÍA',
    isDemo: true,
    messages: [
        { id: 'm3-1', content: 'Hola, ¿siguen disponibles las zapatillas rojas en talla 42?', timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000 - 5 * 60 * 1000), sender: 'Anika Patel', type: 'message', status: 'read' },
        { id: 'm3-2', content: 'Hola Anika! Justo se nos agotó la última unidad. Te avisaremos apenas tengamos stock. ¿Te parece si te llamamos?', timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000 - 2 * 60 * 1000), sender: 'MARÍA', type: 'message', status: 'read' },
        { id: 'm3-3', content: 'Perfecto, entonces quedo a la espera de su llamada. Gracias.', timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000), sender: 'Anika Patel', type: 'message', status: 'read' },
    ]
  },
];
