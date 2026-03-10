import type { SocialPost } from '@/lib/types';

export const demoSocialPosts: SocialPost[] = [
    {
        id: 'post-1',
        channel: 'Facebook',
        accountName: 'SConnect Store',
        accountAvatarId: 'avatar-robot',
        timestamp: 'hace 2 horas',
        content: '¡Nuestra nueva colección de verano ya está aquí! ☀️ Descubre los colores vibrantes y los diseños más frescos para esta temporada. #Verano #Moda #Novedades',
        imageUrlId: 'post-image-2',
        stats: {
            likes: '1.2k',
            comments: 2,
        },
        comments: [
            {
                id: 'comment-1-1',
                author: 'Ana García',
                authorAvatarId: 'avatar-anika',
                text: '¡Me encanta! 😍 ¿Tienen envíos a todo el país?',
                timestamp: 'hace 1h',
                likes: 15,
                replies: [
                    {
                        id: 'reply-1-1-1',
                        author: 'SConnect Store',
                        authorAvatarId: 'user-avatar',
                        text: '¡Hola Ana! Sí, hacemos envíos a todo el país. ¡Esperamos tu pedido! 😊',
                        timestamp: 'hace 30m',
                        likes: 5,
                        replies: [],
                    }
                ],
            },
            {
                id: 'comment-1-2',
                author: 'Luis Rodríguez',
                authorAvatarId: 'avatar-david',
                text: '¿Cuál es el precio de la camisa azul?',
                timestamp: 'hace 45m',
                likes: 3,
                replies: [],
            }
        ]
    },
    {
        id: 'post-2',
        channel: 'Instagram',
        accountName: '@sconnect_style',
        accountAvatarId: 'avatar-abstract',
        timestamp: 'hace 8 horas',
        content: 'Un pequeño vistazo a nuestro próximo lanzamiento. ¿Adivinan qué es? 👀 #Misterio #Próximamente',
        imageUrlId: 'post-image-1',
        stats: {
            likes: '3.4k',
            comments: 1,
        },
        comments: [
            {
                id: 'comment-2-1',
                author: 'Sofia C.',
                authorAvatarId: 'avatar-sophia',
                text: '¡No puedo esperar! Parece increíble.',
                timestamp: 'hace 6h',
                likes: 112,
                replies: [],
            }
        ]
    }
];
