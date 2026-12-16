-- The first 7 products, with photos/video that ship inside the website (/public).
-- Run once after schema.sql. Safe to edit prices/text later from /admin.
-- The photo-to-product matches are a best guess: swap any photo in Admin > Products > Edit.

insert into products (name, subtitle, subtitle_sq, description, description_sq, category, price_cents, image_url, gallery, video_url, sort_order) values

('Theranda', 'The Red Lamp', 'Llamba e Kuqe',
 E'A tower of glass blocks with a ruby heart, lit from within so the whole piece glows amber and red.\n\nTheranda is the ancient name of Prizren, in the south of Kosovo, a town that has had a fortress above its river for centuries.',
 E'Një kullë me blloqe qelqi me zemër rubini, e ndriçuar nga brenda, që e bën gjithë copën të shndrisë në qelibar dhe të kuq.\n\nTheranda është emri i lashtë i Prizrenit, në jug të Kosovës, një qytet që prej shekujsh ka një kala mbi lumin e tij.',
 'Lamps', 17000, '/images/theranda-1.jpg', array['/images/theranda-2.jpg'], '/video/theranda.mp4', 1),

('Dardania', 'The Great Table', 'Tavolina e Madhe',
 E'A broad glass-block table on two crystal pillars, built for candlelight and long evenings.\n\nDardania was the ancient kingdom of the Dardani, in the lands of today''s Kosovo.',
 E'Një tavolinë e gjerë me blloqe qelqi mbi dy shtylla kristali, e bërë për dritën e qirinjve dhe mbrëmje të gjata.\n\nDardania ishte mbretëria e lashtë e dardanëve, në trojet e Kosovës së sotme.',
 'Tables', 14000, '/images/dardania-1.jpg', array['/images/dardania-2.jpg'], null, 2),

('Apollonia', 'The Lantern Lamp', 'Llamba Fener',
 E'A tall lamp of clear glass with a filament glowing inside, standing on a deep red base.\n\nApollonia was an ancient city on the Albanian coast, named for Apollo, god of light.',
 E'Një llambë e gjatë prej qelqi të pastër, me një fije që shndrit brenda, mbi një bazë të kuqe të thellë.\n\nApolonia ishte një qytet i lashtë në bregdetin shqiptar, i emërtuar për Apolonin, zotin e dritës.',
 'Lamps', 4500, '/images/apollonia-1.jpg', '{}', null, 3),

('Ulpiana', 'The Pedestal Table', 'Tavolina me Këmbë',
 E'A slim column of stacked, diamond-cut glass topped with a tray, made for a pair of candles and a quiet corner.\n\nUlpiana was a Roman city of Dardania, a few kilometres from today''s Prishtina, later rebuilt as Justiniana Secunda.',
 E'Një kolonë e hollë me qelq të prerë në diamant, e kurorëzuar me një tabaka, e bërë për dy qirinj dhe një cep të qetë.\n\nUlpiana ishte një qytet romak i Dardanisë, disa kilometra larg Prishtinës së sotme, i ndërtuar më vonë si Justiniana Secunda.',
 'Tables', 8500, '/images/ulpiana-1.jpg', '{}', null, 4),

('Rrënjë', 'The Planter Vase', 'Vazoja e Bimës',
 E'A glass block that turns a plant into a still life.\n\nRrënjë means "root" in Albanian.',
 E'Një bllok qelqi që e kthen një bimë në një natyrë të qetë.\n\nRrënjë është ajo që e mban gjithçka, edhe kur nuk shihet.',
 'Vases', 6000, '/images/rrenje-1.jpg', array['/images/rrenje-2.jpg'], null, 5),

('Shkëndija', 'The Little Spark', 'Shkëndija e Vogël',
 E'A small lamp that glows like an ember inside its glass shade.\n\nShkëndija means "the spark" in Albanian.',
 E'Një llambë e vogël që shndrit si një prush brenda abazhurit të qelqtë.\n\nShkëndija është fjala shqipe për një flakë të vogël që fillon gjithçka.',
 'Lamps', 3000, '/images/shkendija-1.jpg', '{}', '/video/banner.mp4', 6),

('Syth', 'The Bloom Block', 'Blloku i Lules',
 E'A glass block with a hollow for a single stem: one flower, one quiet moment.\n\nSyth means "bud" in Albanian.',
 E'Një bllok qelqi me një zgavër për një kërcell të vetëm: një lule, një çast i qetë.\n\nSyth është fjala shqipe për një lule ende të mbyllur, para se të çelë.',
 'Vases', 1500, '/images/syth-1.jpg', '{}', null, 7);
