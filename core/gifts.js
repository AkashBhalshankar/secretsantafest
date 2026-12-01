// Free, offline gift ideas: match what the person likes against a built-in list. No server, no AI, nothing is sent anywhere.
const enc = encodeURIComponent;
export const amazonUrl = (q) => `https://www.amazon.in/s?k=${enc(q)}`;
export const flipkartUrl = (q) => `https://www.flipkart.com/search?q=${enc(q)}`;

// [title, why, price in rupees, search phrase]
const CATALOG = [
  { keys: ['coffee', 'chai', 'tea', 'filter coffee', 'cafe'], items: [
    ['Filter coffee kit', 'For the daily coffee ritual', 600, 'filter coffee drip kit'],
    ['Insulated travel mug', 'Keeps drinks hot at the desk', 500, 'insulated travel mug'],
    ['Premium tea sampler', 'A few new flavours to try', 450, 'tea sampler gift box'],
    ['Handmade ceramic mug', 'A mug that is only theirs', 300, 'ceramic coffee mug'],
  ] },
  { keys: ['book', 'read', 'novel', 'fiction', 'sci-fi', 'scifi', 'fantasy', 'comics', 'manga'], items: [
    ['Bestselling paperback', 'Easy to pick, easy to love', 350, 'bestselling novel paperback'],
    ['Clip-on book light', 'For reading late', 400, 'clip on book light'],
    ['Leather bookmark set', 'A small gift for readers', 250, 'leather bookmark set'],
    ['Comic or graphic novel', 'Great if they like stories with pictures', 500, 'graphic novel'],
  ] },
  { keys: ['trek', 'hike', 'hiking', 'travel', 'camp', 'outdoor', 'adventure', 'mountain'], items: [
    ['Foldable water bottle', 'Light and handy on any trip', 450, 'collapsible water bottle'],
    ['Travel organiser pouches', 'Keeps the bag tidy', 500, 'travel organiser packing cubes'],
    ['Compact headlamp', 'For treks and power cuts', 600, 'led headlamp rechargeable'],
    ['Quick-dry towel', 'Packs small, dries fast', 450, 'microfiber travel towel'],
  ] },
  { keys: ['music', 'song', 'guitar', 'singing', 'headphone', 'earphone', 'podcast'], items: [
    ['Bluetooth speaker (mini)', 'Music at the desk or on a trip', 900, 'mini bluetooth speaker'],
    ['Earphone case and cable organiser', 'Ends the tangle', 250, 'earphone case organiser'],
    ['Phone stand with speaker dock', 'Handy for calls and music', 500, 'phone stand'],
    ['Guitar picks and capo set', 'A useful add-on for guitar players', 400, 'guitar picks capo set'],
  ] },
  { keys: ['cook', 'food', 'foodie', 'baking', 'bake', 'chef', 'kitchen', 'snack', 'chocolate', 'sweet'], items: [
    ['Gourmet chocolate box', 'Always welcome', 500, 'chocolate gift box'],
    ['Spice gift set', 'For people who love to cook', 600, 'spice gift set'],
    ['Silicone baking set', 'Useful and easy to store', 700, 'silicone baking set'],
    ['Dry fruits gift box', 'A classic that works for everyone', 800, 'dry fruits gift box'],
  ] },
  { keys: ['fitness', 'gym', 'run', 'running', 'yoga', 'sport', 'cricket', 'football', 'badminton', 'health', 'workout'], items: [
    ['Yoga mat', 'A good one lasts for years', 700, 'yoga mat'],
    ['Resistance bands set', 'Workout anywhere', 500, 'resistance bands set'],
    ['Steel shaker bottle', 'For the gym bag', 450, 'steel shaker bottle'],
    ['Skipping rope', 'Cheap, simple and effective', 250, 'skipping rope'],
  ] },
  { keys: ['tech', 'gadget', 'gaming', 'game', 'computer', 'laptop', 'phone', 'coding', 'programming', 'keyboard'], items: [
    ['Laptop stand', 'Better posture at the desk', 800, 'laptop stand'],
    ['Wireless mouse', 'A small upgrade they will use daily', 700, 'wireless mouse'],
    ['Cable organiser box', 'Tames the cables', 350, 'cable organiser'],
    ['Mini desk fan or lamp (USB)', 'A tidy, useful desk gadget', 500, 'usb desk lamp'],
  ] },
  { keys: ['plant', 'garden', 'nature', 'flower', 'green'], items: [
    ['Money plant in a pot', 'Hard to kill, nice to look at', 350, 'indoor plant with pot'],
    ['Succulent set', 'Low care desk plants', 450, 'succulent plants set'],
    ['Self-watering planter', 'For busy people', 400, 'self watering planter'],
    ['Seed starter kit', 'A little project to grow', 500, 'herb seed starter kit'],
  ] },
  { keys: ['art', 'draw', 'paint', 'sketch', 'craft', 'diy', 'creative', 'design', 'photo', 'photography'], items: [
    ['Sketchbook and pencil set', 'Starts any creative session', 500, 'sketchbook pencil set'],
    ['Watercolour set', 'Colour for beginners and pros', 600, 'watercolor paint set'],
    ['Mini photo prints frame', 'Turns photos into decor', 450, 'photo frame collage'],
    ['Calligraphy pen set', 'Pretty handwriting made easy', 400, 'calligraphy pen set'],
  ] },
  { keys: ['movie', 'film', 'series', 'netflix', 'cinema', 'anime'], items: [
    ['Popcorn and snack hamper', 'A movie night in a box', 500, 'popcorn gift hamper'],
    ['Cosy blanket', 'For binge-watching', 800, 'soft throw blanket'],
    ['Movie poster', 'For their favourite film', 300, 'movie poster'],
    ['Phone tripod', 'Hands-free viewing', 450, 'phone tripod stand'],
  ] },
  { keys: ['pet', 'dog', 'cat', 'puppy', 'kitten'], items: [
    ['Pet toy set', 'For the furry family member', 400, 'pet toy set'],
    ['Pet photo mug', 'A mug with their pet on it', 400, 'personalised pet mug'],
    ['Treat jar', 'Neat and useful', 350, 'pet treat jar'],
  ] },
  { keys: ['skincare', 'beauty', 'perfume', 'fashion', 'grooming', 'makeup', 'self care', 'spa'], items: [
    ['Bath and body gift set', 'A little self-care', 700, 'bath and body gift set'],
    ['Scented candle', 'Calm and cosy', 400, 'scented candle'],
    ['Lip balm and hand cream set', 'Small but loved', 350, 'lip balm hand cream gift set'],
    ['Silk scrunchie or scarf', 'Simple and stylish', 400, 'scarf stole'],
  ] },
  { keys: ['board game', 'puzzle', 'cards', 'chess', 'quiz', 'trivia', 'carrom', 'ludo'], items: [
    ['Travel chess set', 'Play anywhere', 450, 'travel chess set'],
    ['Playing cards (premium)', 'Always useful', 250, 'premium playing cards'],
    ['Jigsaw puzzle (500 pieces)', 'A calm weekend project', 500, 'jigsaw puzzle 500 pieces'],
    ['Party card game', 'Fun with friends and family', 700, 'party card game'],
  ] },
];

// Safe picks when nothing matches, or to fill up to five.
const GENERAL = [
  ['Desk organiser', 'Neat desk, clear head', 450, 'desk organiser'],
  ['Notebook and pen set', 'Never wrong at the office', 400, 'notebook pen gift set'],
  ['Scented candle', 'Calm and cosy', 400, 'scented candle'],
  ['Gourmet chocolate box', 'Always welcome', 500, 'chocolate gift box'],
  ['Insulated steel bottle', 'Useful every day', 600, 'insulated steel water bottle'],
  ['Small potted plant', 'Brightens the desk', 350, 'indoor plant with pot'],
  ['Dry fruits gift box', 'A classic that works for everyone', 800, 'dry fruits gift box'],
  ['Cosy desk blanket or shawl', 'For cold AC rooms', 700, 'shawl blanket'],
];

const words = (t) => String(t ?? '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();

export function cleanBudget(b) {
  const n = Math.round(Number(String(b ?? '').replace(/[^\d.]/g, '')));
  return Number.isFinite(n) && n >= 50 && n <= 100000 ? n : 500;
}

/** Five gift ideas at or under the budget, matched to what the person likes. Always returns 5. */
export function suggestGifts(interest, budget) {
  const text = ` ${words(interest)} `;
  const limit = cleanBudget(budget);
  const scored = CATALOG.map((c) => ({ c, score: c.keys.filter((k) => text.includes(` ${k} `) || text.includes(` ${k}s `) || text.includes(k)).length })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  const picks = [];
  const seen = new Set();
  const add = (it) => { if (!seen.has(it[0]) && it[2] <= limit) { seen.add(it[0]); picks.push(it); } };
  // Round-robin across matching categories so a mixed interest gets mixed ideas.
  const pools = scored.map((x) => x.c.items);
  for (let i = 0; picks.length < 5 && pools.some((p) => i < p.length); i++) pools.forEach((p) => { if (i < p.length && picks.length < 5) add(p[i]); });
  GENERAL.forEach((g) => { if (picks.length < 5) add(g); });
  // If the budget is very low, show the cheapest items instead of nothing.
  if (picks.length < 5) [...GENERAL, ...CATALOG.flatMap((c) => c.items)].sort((a, b) => a[2] - b[2]).forEach((g) => { if (picks.length < 5 && !seen.has(g[0])) { seen.add(g[0]); picks.push(g); } });
  return picks.slice(0, 5).map(([title, why, price, search]) => ({ title, why, price: Math.min(price, limit), amazon: amazonUrl(search), flipkart: flipkartUrl(search) }));
}
