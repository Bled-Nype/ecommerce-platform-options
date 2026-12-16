-- The first 7 products, with photos/video that ship inside the website (/public).
-- Run once after schema.sql. Safe to edit prices/text later from /admin.
-- The photo-to-product matches are a best guess: swap any photo in Admin > Products > Edit.

insert into products (name, subtitle, description, category, price_cents, image_url, gallery, video_url, sort_order) values

('Lychnidos', 'The Red Lamp',
 E'A tower of glass blocks with a ruby heart, lit from within so the whole piece glows amber and red.\n\nLychnidos is the ancient name of Ohrid, often read as "the city of light".',
 'Lamps', 17000, '/images/lychnidos-1.jpg', array['/images/lychnidos-2.jpg'], '/video/lychnidos.mp4', 1),

('Dardania', 'The Great Table',
 E'A broad glass-block table on two crystal pillars, built for candlelight and long evenings.\n\nDardania was the ancient kingdom of the Dardani, in the lands of today''s Kosovo.',
 'Tables', 14000, '/images/dardania-1.jpg', array['/images/dardania-2.jpg'], null, 2),

('Apollonia', 'The Lantern Lamp',
 E'A tall lamp of clear glass with a filament glowing inside, standing on a deep red base.\n\nApollonia was an ancient city on the Albanian coast, named for Apollo, god of light.',
 'Lamps', 4500, '/images/apollonia-1.jpg', '{}', null, 3),

('Scodra', 'The Pedestal Table',
 E'A slim column of stacked, diamond-cut glass topped with a tray, made for a pair of candles and a quiet corner.\n\nScodra was the royal city of the Illyrians, on the shore of Lake Shkodër.',
 'Tables', 8500, '/images/scodra-1.jpg', '{}', null, 4),

('Rrënjë', 'The Planter Vase',
 E'A glass block that turns a plant into a still life.\n\nRrënjë means "root" in Albanian.',
 'Vases', 6000, '/images/rrenje-1.jpg', array['/images/rrenje-2.jpg'], null, 5),

('Shkëndija', 'The Little Spark',
 E'A small lamp that glows like an ember inside its glass shade.\n\nShkëndija means "the spark" in Albanian.',
 'Lamps', 3000, '/images/shkendija-1.jpg', '{}', '/video/banner.mp4', 6),

('Syth', 'The Bloom Block',
 E'A glass block with a hollow for a single stem: one flower, one quiet moment.\n\nSyth means "bud" in Albanian.',
 'Vases', 1500, '/images/syth-1.jpg', '{}', null, 7);
