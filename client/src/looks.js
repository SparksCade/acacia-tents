// Décor looks from the business's own videos. Media lives in client/public/media.
// Client names on welcome boards are blurred or cut out of every photo and clip.
export const LOOKS = [
  {
    id: 'red-white',
    eventType: 'Wedding (aroos)',
    name: 'Red & white aroos',
    line: 'Red carpet entrance, draped arch, red-and-white stage with the couple\'s sofa, grass floor.',
    clip: '/media/look-red-white.mp4',
    poster: '/media/rw-tables.jpg',
    photos: ['/media/rw-entrance.jpg', '/media/rw-stage.jpg', '/media/rw-tent.jpg', '/media/rw-tables.jpg'],
    pack: 'Aroos red & white'
  },
  {
    id: 'green-gold',
    eventType: 'Wedding (aroos)',
    name: 'Green & gold',
    line: 'White tent with chandeliers, floral arch, green linen and gold chairs.',
    clip: '/media/look-green-gold.mp4',
    poster: '/media/gg-chandelier.jpg',
    photos: ['/media/gg-carpet.jpg', '/media/gg-chandelier.jpg', '/media/gg-flowers.jpg', '/media/gg-table.jpg', '/media/gg-gold.jpg'],
    pack: 'Aroos green & gold'
  },
  {
    id: 'orange-white',
    eventType: 'Wedding (aroos)',
    name: 'Orange & white',
    line: 'Warm orange draping on white pagodas, red carpet, white chairs.',
    clip: '/media/look-orange.mp4',
    poster: '/media/or-entrance.jpg',
    photos: ['/media/or-entrance.jpg', '/media/or-tent.jpg'],
    pack: 'Wedding, 300 guests'
  },
  {
    id: 'home',
    eventType: 'Soodonis',
    name: 'Soodonis at home',
    line: 'Draped walls, chandelier and flowers that turn a sitting room into a celebration.',
    clip: '/media/look-home.mp4',
    poster: '/media/home-soodonis.jpg',
    photos: ['/media/home-soodonis.jpg', '/media/home-drapes.jpg'],
    pack: 'Soodonis home setup'
  },
  {
    id: 'hall',
    eventType: 'Other',
    name: 'Hall decoration',
    line: 'Red carpet aisle, draped walls and covered chairs with sashes.',
    clip: '/media/look-hall.mp4',
    poster: '/media/hall-carpet.jpg',
    photos: ['/media/hall-carpet.jpg'],
    pack: 'Hall decoration'
  },
  {
    id: 'corporate',
    eventType: 'Corporate / workshop',
    name: 'Corporate & large events',
    line: 'Rows of white tents, stage, podium and covered seating for hundreds.',
    clip: '/media/look-corporate.mp4',
    poster: '/media/corp-chairs.jpg',
    photos: ['/media/corp-tents.jpg', '/media/corp-chairs.jpg', '/media/corp-hall.jpg', '/media/corp-pagodas.jpg'],
    pack: 'Meeting, 100 guests'
  }
];
export const lookById = (id) => LOOKS.find((l) => l.id === id);
