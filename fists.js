// What a fist of food weighs. For the real app too.
// A fist stands for one cup (about 240 ml), so airy food weighs much less than wet or solid food.
// The first line whose words fit the name wins, so the order matters: potetgull before potet, kyllingsuppe before kylling.
// From: 'usda' = weight of one cup in USDA tables, 'solid' = 240 ml of solid food, 'guess' = no table found, Claude's estimate.
export const FISTS = [ // [kind, grams, from, words]
  ['Oil, butter, spreads', 0, 'usda', /olje|\boil\b|smør(?!brød)|butter|margarin|majones|mayo|syltetøy|\bjam\b|nugatti|nutella|kremost|cream cheese|dressing|pesto|honning|honey/], // 0 = measured with spoons
  ['Crisps', 25, 'guess', /potetgull|chips|crisps|nachos|tortillachips/],
  ['Popcorn', 10, 'usda', /popcorn/],
  ['Sweets, chocolate', 160, 'guess', /sjokolade|chocolate|godteri|smågodt|candy|sweets/],
  ['Ice cream', 130, 'usda', /iskrem|\bis\b|fløteis|ice cream|sorbet/],
  ['Porridge, soup, stew', 240, 'usda', /grøt|porridge|oatmeal|suppe|soup|gryte|stew|lapskaus|chili|curry|masala|saus|sauce/],
  ['Cottage cheese', 225, 'usda', /cottage/],
  ['Yoghurt, pudding, drinks', 240, 'usda', /skyr|yog|kesam|kvarg|quark|pudding|rømme|melk|milk|juice|smoothie/],
  ['Cooked pasta, noodles', 140, 'usda', /pasta|spag|makaroni|macaroni|mac and|nudler|noodle|lasagne/],
  ['Cooked rice, grains', 160, 'usda', /\bris\b|(jasmin|basmati|fullkorn)s?ris|\brice\b|couscous|bulgur|quinoa/],
  ['Fries', 80, 'guess', /pommes|fries|frites/],
  ['Mashed potatoes', 200, 'usda', /potetmos|mashed/],
  ['Potatoes', 160, 'usda', /potet|potato/],
  ['Minced, diced or sliced meat', 130, 'usda', /deig|mince|ground|kjøttbolle|meatball|strimle|terning|diced|skinke|\bham\b|bacon|pålegg|salami|kebab|\begg/],
  ['Meat or fish in one piece', 250, 'solid', /kylling|chicken|kalkun|turkey|kjøtt|meat|biff|beef|steak|svin|pork|lam\b|lamb|kotelett|filet|laks|salmon|torsk|\bcod\b|fisk|fish|tofu|pølse|sausage/],
  ['Oats, muesli', 80, 'usda', /havregryn|\boats\b|rolled oats|müsli|musli|muesli/],
  ['Granola', 110, 'guess', /granola|crüsli/],
  ['Flakes, puffed cereal', 30, 'usda', /flak|puff|frokostblanding|cereal/],
  ['Nuts', 140, 'usda', /nøtt|mandel|mandler|almond|cashew|peanut|walnut|\bnuts?\b/],
  ['Dried fruit', 170, 'usda', /rosin|raisin|tørket|dried|dadler|dates/],
  ['Beans, lentils', 200, 'usda', /bønne|beans?\b|linser|lentil|kikert|chickpea/],
  ['Cooked vegetables', 150, 'usda', /brokkoli|broccoli|blomkål|cauliflower|erter|\bpeas\b|\bmais\b|wok/],
  ['Leaf salad', 40, 'usda', /salat|lettuce|spinat|spinach|ruccola|salad/],
  ['Raw vegetables', 130, 'usda', /gulrot|gulrøtter|carrot|agurk|cucumber|tomat|paprika|pepper|kål|cabbage/],
  ['Berries, fruit', 150, 'usda', /bær|berr|eple|apple|banan|drue|grape|pære|pear|appelsin|orange|mango|melon|ananas|kiwi|frukt|fruit/],
  ['Grated cheese', 110, 'usda', /ost\b|cheese/],
  ['Cake, buns', 100, 'guess', /kake|cake|bolle|\bbuns?\b|muffin|vaffel|vafler|waffle/],
  ['Bread', 60, 'guess', /brød|bread|rundstykke|baguette|loff|lompe|tortilla/],
];
export const OTHER_FOOD = 150; // a name that fits nothing: about the middle of the list
export const fistOf = (name) => { const s = name.toLowerCase(), f = FISTS.find((x) => x[3].test(s)); return f ? f[1] : OTHER_FOOD; }; // 0 = use spoons
