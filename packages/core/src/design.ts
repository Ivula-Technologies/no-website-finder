import type { Art } from "./art";
import type { Lead } from "./types";

/**
 * A first website design for a business, made only from its public listing. The words are general to
 * the trade and shown as sample text: never add facts, reviews or claims we can't know.
 */
export type Design = {
  /** poster: a wall of color. split: words beside a drawing. sign: the name over the door. */
  layout: "poster" | "split" | "sign";
  font: "wide" | "round" | "serif" | "tall";
  /** page, text, main colour, text on it, tinted panel, and the colour of the drawing */
  colors: { bg: string; ink: string; main: string; onMain: string; soft: string; pop: string };
  art: Art;
  /** Drawing on the left instead of the right. */
  flip: boolean;
  headline: string;
  intro: string;
  /** What customers come in saying: [their words, what they need, a sentence about it]. */
  ask: string;
  needs: [says: string, title: string, text: string][];
  offerTitle: string;
  offers: string[];
  action: string;
};
type Business = Pick<Lead, "name" | "category" | "city">;

export const PALETTES = {
  cobalt: { bg: "#f1f4ff", ink: "#0c1440", main: "#1f3fe0", onMain: "#ffffff", soft: "#d3dcff", pop: "#ffb61c" },
  tomato: { bg: "#fff6ee", ink: "#3a0f0a", main: "#c92f19", onMain: "#ffffff", soft: "#ffdcc4", pop: "#ffc52e" },
  forest: { bg: "#f3f7ec", ink: "#10281a", main: "#1c5a38", onMain: "#ffffff", soft: "#d3e7bd", pop: "#ff9a4d" },
  sun: { bg: "#fffbe9", ink: "#2b2100", main: "#ffc726", onMain: "#2b2100", soft: "#ffeaa6", pop: "#d8401f" },
  night: { bg: "#f4f4f1", ink: "#141414", main: "#161719", onMain: "#ffffff", soft: "#dededa", pop: "#ff5a1f" },
  berry: { bg: "#fff3f6", ink: "#3b0a22", main: "#a3134f", onMain: "#ffffff", soft: "#ffd3e0", pop: "#ffab5c" },
  lagoon: { bg: "#eef9f8", ink: "#06302f", main: "#08696b", onMain: "#ffffff", soft: "#bfe8e4", pop: "#ff8468" },
  violet: { bg: "#f6f3ff", ink: "#1f1147", main: "#4a2bb8", onMain: "#ffffff", soft: "#ddd2ff", pop: "#ff94bd" },
  peach: { bg: "#fff5f0", ink: "#401b12", main: "#ffb59a", onMain: "#401b12", soft: "#ffe0d3", pop: "#b3261e" },
  mint: { bg: "#f2fbf5", ink: "#08301d", main: "#a9e5c4", onMain: "#08301d", soft: "#d2f3df", pop: "#d9471f" },
  sky: { bg: "#f1f9ff", ink: "#06294a", main: "#a8d8ff", onMain: "#06294a", soft: "#d3ebff", pop: "#e0482f" },
} as const;

type Look = Omit<Design, "colors" | "flip"> & { colors: (keyof typeof PALETTES)[] };
type Theme = Look & { match: RegExp };

// In every text, {in} becomes " in Chattanooga" or nothing, and {city} the city.
const PETS: Look = { layout: "split", font: "round", art: "dog", colors: ["sun", "mint", "sky", "peach"],
    headline: "Good hands for good animals.", intro: "Tell us about yours, and we'll find a time{in}.",
    ask: "How's your best friend?", needs: [["A little smelly", "A good wash", "They'll go home soft and pleased with themselves."], ["Overgrown", "A trim", "Tell us how they are with clippers."], ["Nervous with strangers", "Taking it slow", "Let us know, and we'll give them time."], ["Home alone too much", "Company", "Ask us about the days you need."]],
    offerTitle: "For your animal", offers: ["Everyday care", "Special care", "First visits", "Advice"], action: "Call about your pet" };
const SHOP: Look = { layout: "sign", font: "round", art: "bag", colors: ["tomato", "cobalt", "sun", "lagoon"],
    headline: "Come in and look around.", intro: "A local shop{in} that's worth the stop.",
    ask: "What are you looking for?", needs: [["Something specific", "Ask us first", "Call, and we'll check if it's here before you drive over."], ["A gift", "Gifts", "Tell us who it's for."], ["I'll know when I see it", "Browsing", "Take your time."], ["You don't have it?", "Special orders", "Ask us what we can bring in."]],
    offerTitle: "In the shop", offers: ["New in", "Customer favorites", "Gifts", "Special orders"], action: "Call the shop" };
const CLOTHES: Look = { layout: "sign", font: "serif", art: "hanger", colors: ["berry", "peach", "night", "violet"],
    headline: "Your new favorite is in here.", intro: "Come in, try things on and take your time{in}.",
    ask: "What's it for?", needs: [["Every day", "Everyday wear", "The things you'll reach for first."], ["Going out", "Something special", "Tell us where, and we'll pull a few ideas."], ["I'm not sure of my size", "Trying it on", "That's what the mirror is for."], ["It's a gift", "Gifts", "Tell us what they usually wear."]],
    offerTitle: "On the rail", offers: ["New in", "Everyday wear", "Special occasions", "Accessories", "Gifts"], action: "Call the shop" };
const METAL: Look = { layout: "poster", font: "wide", art: "gear", colors: ["night", "tomato", "cobalt"],
    headline: "Built to be used.", intro: "Tell us what you need made or fixed{in}.",
    ask: "What's the job?", needs: [["I need a part", "Parts", "Bring a drawing, or the old one."], ["Something broke", "Repairs", "Tell us what it does and what it's made of."], ["It's a one-off", "Custom work", "Unusual jobs are welcome."], ["We need a lot of them", "Bigger orders", "Tell us the quantity and the date."]],
    offerTitle: "What we do", offers: ["Custom work", "Repairs", "Parts", "Bigger orders"], action: "Ask for a quote" };
const EAT: Look = { layout: "sign", font: "serif", art: "fork", colors: ["tomato", "forest", "sun", "lagoon"],
    headline: "Pull up a chair.", intro: "Good food and good company{in}. Come hungry.",
    ask: "What are you in the mood for?", needs: [["Something quick", "Lunch", "Good food that doesn't take all afternoon."], ["A proper dinner", "Dinner", "Bring someone you like talking to."], ["Eating at home", "Takeout", "Call it in and pick it up hot."], ["Feeding a crowd", "Catering", "Tell us the date and how many are coming."]],
    offerTitle: "On the menu", offers: ["Starters", "House favorites", "Sides", "Desserts", "Drinks"], action: "Call to order" };
const STAY: Look = { layout: "sign", font: "serif", art: "tent", colors: ["forest", "night", "sky"],
    headline: "Stay a little longer.", intro: "Your stop{in}. Call to ask about dates.",
    ask: "What kind of trip is it?", needs: [["Passing through", "One night", "Somewhere to stop, rest and start fresh."], ["A proper break", "Longer stays", "Ask us about a few days or more."], ["With the family", "Families and groups", "Tell us how many, and we'll work out the rest."], ["We've never been", "Things to do", "Ask us what's worth seeing nearby."]],
    offerTitle: "Your stay", offers: ["Short stays", "Longer stays", "Groups", "Things to do nearby"], action: "Ask about dates" };
const CARE: Look = { layout: "split", font: "round", art: "heart", colors: ["lagoon", "sky", "violet"],
    headline: "Care that's close to home.", intro: "New and returning patients{in} can call to arrange a visit.",
    ask: "How can we help?", needs: [["I'm new here", "New patients", "Call, and we'll tell you what to bring."], ["I need an appointment", "Appointments", "Let us know what it's about and when suits you."], ["I have a question", "Questions", "It's better to ask than to wonder."], ["It's for my family", "Family", "Tell us who it's for, and we'll help you plan."]],
    offerTitle: "How we can help", offers: ["New patients", "Appointments", "Follow-up visits", "Questions about your care"], action: "Arrange a visit" };
const HELLO: Look = { layout: "split", font: "round", art: "hello", colors: ["cobalt", "sun", "lagoon", "violet"],
  headline: "Hello, {city}.", intro: "Get in touch and tell us what you need.",
  ask: "How can we help?", needs: [["I'm new here", "Getting started", "Tell us what you're after, and we'll take it from there."], ["I need a price", "Prices and quotes", "A few details are enough to begin."], ["I have a question", "Questions", "Ask away. That's what we're here for."], ["I've been before", "Welcome back", "Call us, and pick up where you left off."]],
  offerTitle: "How we can help", offers: ["What we do", "How it works", "Prices and quotes", "Questions"], action: "Get in touch" };

// The first match wins, so the exceptions come first.
const THEMES: Theme[] = [
  { match: /adult|storage|computer|it service|bartending|driving school/, ...HELLO },
  { match: /liquor|smoke|tobacco|vape|cigar/, layout: "sign", font: "tall", art: "bag", colors: ["night", "forest", "berry"],
    headline: "Good stock. Straight advice.", intro: "Come in and have a look around{in}.",
    ask: "What are you after?", needs: [["My usual", "Your usual", "Call ahead, and we'll check it's on the shelf."], ["Something new", "Ask us", "Tell us what you like, and we'll point you to something close."], ["A gift", "Gifts", "Tell us who it's for and what you'd like to spend."], ["Something you don't have", "Special orders", "Ask us what we can bring in."]],
    offerTitle: "On the shelves", offers: ["Favorites", "New in", "Gifts", "Special orders"], action: "Call the shop" },
  { match: /veterin|animal hospital/, layout: "split", font: "round", art: "dog", colors: ["lagoon", "sky", "mint"],
    headline: "For the ones who can't tell you where it hurts.", intro: "Care for your animals{in}. Call to arrange a visit.",
    ask: "What's worrying you?", needs: [["Something isn't right", "Sick visits", "Tell us what's changed and when it started."], ["It's time for a check", "Check-ups", "A good look over, and time for your questions."], ["We just got a puppy", "New pets", "Start with a hello, before anything else."], ["They hate the vet", "Taking it slow", "Tell us when you call, and we'll plan for it."]],
    offerTitle: "How we can help", offers: ["Check-ups", "Sick visits", "New pets", "Questions about care"], action: "Arrange a visit" },
  { match: /pet groom|dog groom/, ...PETS },
  { match: /dog train|horse|pet board|pet sit|kennel|animal or pet service|dog walk/, ...PETS, headline: "Happier animals. Calmer homes.",
    needs: [["They don't listen", "Better habits", "Small steps, repeated often. Tell us what you'd like to change."], ["They're nervous", "Building confidence", "We'll go at their pace, not ours."], ["We're going away", "Someone to look after them", "Tell us the dates and what they're used to."], ["They're new to us", "Getting started", "The first weeks matter. Ask us anything."]],
    offers: ["First visits", "Everyday care", "Better habits", "Advice"] },
  { match: /pet store|music and dvd|video game|childrens cloth.*store|auto parts|butcher/, ...SHOP },
  { match: /child\w* cloth|bridal/, ...CLOTHES },
  { match: /machine shop|metal|sandblast/, ...METAL },
  { match: /food truck|meat/, ...EAT },
  { match: /holiday rental|vacation/, ...STAY },
  { match: /family practice/, ...CARE },
  { match: /plumb|septic|drain|water heater/, layout: "poster", font: "wide", art: "tap", colors: ["cobalt", "sky", "tomato"],
    headline: "Water, where it should be.", intro: "Leaks, clogs and new fixtures{in}. Call and tell us what's going on.",
    ask: "What's the water doing?", needs: [["It's dripping", "Leaks and repairs", "Small leaks get expensive. Tell us where it is and how long it's been going."], ["It won't drain", "Drains and clogs", "Slow sink, blocked toilet or a drain that keeps backing up."], ["There's no hot water", "Water heaters", "Repairs when it can be saved, and a replacement when it can't."], ["I want something new", "Fixtures and remodels", "Taps, toilets, showers and the pipes behind them."]],
    offerTitle: "What we do", offers: ["Leaks and repairs", "Drains and clogs", "Water heaters", "Faucets and fixtures", "Pipes and remodels"], action: "Call now" },
  { match: /electric/, layout: "poster", font: "wide", art: "bulb", colors: ["night", "sun", "cobalt"],
    headline: "Let's get the lights back on.", intro: "Electrical work{in}, from a dead outlet to a new panel.",
    ask: "What needs power?", needs: [["An outlet is dead", "Repairs and troubleshooting", "We find out why first, then fix it."], ["The breaker keeps tripping", "Panels and wiring", "Your panel is telling you something. Let's see what."], ["I want better lighting", "Lighting", "Inside, outside, and the switches in the right places."], ["We're remodeling", "New wiring", "Get the wiring planned before the walls close up."]],
    offerTitle: "What we do", offers: ["Repairs and troubleshooting", "Outlets and switches", "Lighting", "Panels and wiring", "Fans and appliances"], action: "Call now" },
  { match: /hvac|heating|air condition|refrigerat/, layout: "poster", font: "wide", art: "breeze", colors: ["sky", "tomato", "cobalt"],
    headline: "Just the right temperature.", intro: "Heating and cooling{in}. Too hot, too cold or time for a new system? Give us a call.",
    ask: "How does it feel in there?", needs: [["It's too hot", "Air conditioning repair", "Weak air, warm air or no air at all."], ["It's too cold", "Heating repair", "Get the heat working before the next cold night."], ["The bills keep climbing", "Tune-ups", "A system that's looked after works less to do the same job."], ["The unit is old", "New systems", "Find out what size and type fits your home."]],
    offerTitle: "What we do", offers: ["Cooling repair", "Heating repair", "New systems", "Seasonal tune-ups", "Vents and ducts"], action: "Call now" },
  { match: /roof|gutter|siding/, layout: "poster", font: "wide", art: "roof", colors: ["night", "tomato", "forest"],
    headline: "Good roofs keep quiet.", intro: "Repairs, replacements and storm damage{in}. Ask us to take a look.",
    ask: "What's happening up there?", needs: [["There's a leak", "Roof repairs", "Stains on the ceiling usually start somewhere else. We trace it back."], ["A storm came through", "Storm damage", "Get it checked while the damage is still small."], ["It's getting old", "Roof replacement", "Talk through materials, timing and cost before you decide."], ["The gutters overflow", "Gutters", "Water off the roof and away from the house."]],
    offerTitle: "What we do", offers: ["Roof repairs", "Roof replacement", "Storm damage", "Gutters", "Inspections"], action: "Ask for a quote" },
  { match: /florist|flower/, layout: "sign", font: "serif", art: "flower", colors: ["peach", "berry", "mint"],
    headline: "Say it with something that blooms.", intro: "Flowers and gifts{in}, made up for the person you have in mind.",
    ask: "Who are they for?", needs: [["Someone I love", "Bouquets", "Tell us their favorite color and we'll start there."], ["A wedding", "Wedding flowers", "Bring your ideas, your date and any pictures you've saved."], ["Someone who's hurting", "Sympathy flowers", "We'll help you choose something gentle and right."], ["Just because", "Everyday flowers", "The best reason of all. Come and see what's fresh."]],
    offerTitle: "From the shop", offers: ["Bouquets", "Weddings", "Sympathy", "Plants", "Gifts"], action: "Order flowers" },
  { match: /landscap|lawn|tree|garden|nursery/, layout: "split", font: "round", art: "leaf", colors: ["forest", "mint", "sun"],
    headline: "A yard you'll want to be in.", intro: "Planting, care and clean-ups for gardens and outdoor spaces{in}.",
    ask: "How does your yard look?", needs: [["Overgrown", "Clean-ups", "One good clear-out, so you can see what you've got."], ["Bare", "Planting and design", "Start with the sun, the soil and how you want to use it."], ["Fine, but I'm tired", "Regular care", "We look after it, so your weekends are yours."], ["I need advice", "Help choosing", "Find out what will grow in your spot."]],
    offerTitle: "What we do", offers: ["Planting and design", "Seasonal care", "Clean-ups", "Advice for your space"], action: "Get in touch" },
  { match: /car wash|detailing|window tint/, layout: "poster", font: "wide", art: "bubbles", colors: ["cobalt", "lagoon", "sun"],
    headline: "Drive out shining.", intro: "Give your car the good treatment{in}.",
    ask: "What does it need?", needs: [["It's dusty", "Wash", "In, clean, and back on the road."], ["The inside is worse", "Interior", "Crumbs, stains and whatever is under the seats."], ["Everything, please", "Full detail", "Inside and out, top to bottom."], ["I'm selling it", "Ready to sell", "A clean car makes a better first impression."]],
    offerTitle: "Pick your shine", offers: ["Wash", "Interior", "Full detail", "Finishing touches"], action: "Call to book" },
  { match: /tow(ing)?\b/, layout: "poster", font: "wide", art: "truck", colors: ["sun", "night", "tomato"],
    headline: "Stuck? We're on our way.", intro: "Towing and roadside help{in}. Tell us where you are.",
    ask: "What happened?", needs: [["It won't start", "Roadside help", "Tell us where you are and what it's doing."], ["I've been in an accident", "Recovery", "Make sure everyone is safe first. Then call us."], ["It has to go to a shop", "Towing", "Let us know where from and where to."], ["I'm locked out", "Lockouts", "Call and tell us the make and model."]],
    offerTitle: "Call us for", offers: ["Towing", "Roadside help", "Recovery", "Moving a vehicle"], action: "Call for a tow" },
  { match: /(auto|vehicle|motorcycle|car|truck|rv|trailer) dealer|used auto/, layout: "poster", font: "wide", art: "car", colors: ["cobalt", "tomato", "night"],
    headline: "Your next drive starts here.", intro: "Come and see what's on the lot{in}, and take your time.",
    ask: "What are you after?", needs: [["My first car", "First cars", "Tell us your budget, and we'll start from there."], ["Something bigger", "Room for everyone", "Family, dogs, tools or all three."], ["I've got one to trade", "Trade-ins", "Bring it with you, and we'll take a look."], ["Just looking", "On the lot", "Look around as long as you like."]],
    offerTitle: "At the lot", offers: ["What's in now", "Test drives", "Trade-ins", "Ways to pay"], action: "Call the lot" },
  { match: /tire|auto|car |vehicle|mechanic|motor|truck|transmission|collision/, layout: "poster", font: "wide", art: "car", colors: ["tomato", "night", "sun", "cobalt"],
    headline: "Back on the road, {city}.", intro: "Tell us what your vehicle is doing, and we'll tell you what comes next.",
    ask: "What's it doing?", needs: [["It makes a noise", "Diagnostics", "Tell us when it happens: starting, turning, stopping or all the time."], ["The brakes feel wrong", "Brakes", "Squealing, grinding or a soft pedal. Don't wait on this one."], ["A light came on", "Warning lights", "We find out what it means before replacing anything."], ["It's due a service", "Routine service", "Oil, filters, fluids and a look over the rest."]],
    offerTitle: "In the shop", offers: ["Diagnostics", "Brakes", "Engine and transmission", "Tires and wheels", "Routine service"], action: "Call the shop" },
  { match: /barber/, layout: "poster", font: "tall", art: "scissors", colors: ["night", "tomato", "forest"],
    headline: "Sit down. Look sharp.", intro: "Cuts, fades and beards{in}. Call ahead or stop by.",
    ask: "What are we doing today?", needs: [["The usual", "Haircuts", "Tell us once, and it gets easier every time."], ["Something new", "Fades and styles", "Bring a picture. It helps more than you'd think."], ["This beard", "Beard trims", "Shaped, lined up and tidy."], ["It's for my kid", "Kids' cuts", "Patient hands, even for the ones who won't sit still."]],
    offerTitle: "On the board", offers: ["Haircuts", "Fades", "Beard trims", "Shaves", "Kids' cuts"], action: "Book a cut" },
  { match: /tattoo|pierc/, layout: "poster", font: "tall", art: "thread", colors: ["night", "berry", "violet"],
    headline: "Wear what you mean.", intro: "Bring us an idea, and we'll work it out together{in}.",
    ask: "Where are you at?", needs: [["I have a design", "Custom work", "Bring your references, the size and where it's going."], ["It's my first", "First tattoos", "Ask anything. There are no silly questions."], ["I want a cover-up", "Cover-ups", "Come in and show us what we're working with."], ["A piercing", "Piercings", "Talk through placement, jewelry and aftercare."]],
    offerTitle: "In the studio", offers: ["Custom work", "Flash", "Cover-ups", "Piercings", "Aftercare"], action: "Ask about a booking" },
  { match: /hair/, layout: "split", font: "serif", art: "hair", colors: ["berry", "peach", "violet"],
    headline: "Leave feeling like yourself.", intro: "Cut, color and care{in}. Call to find a time that suits you.",
    ask: "What's your hair telling you?", needs: [["It needs a cut", "Cuts and styling", "From a small tidy-up to a whole new shape."], ["I want a new color", "Color", "Start with a chat about what suits you and how much upkeep you want."], ["It's tired", "Treatments", "Give it some care and a break from the heat."], ["There's a big day coming", "Special occasions", "Tell us the date early, and we'll plan around it."]],
    offerTitle: "In the chair", offers: ["Cuts and styling", "Color", "Treatments", "Special occasions"], action: "Book a visit" },
  { match: /medical spa|nail|salon|spa\b|beauty|massage|lash|brow|skin|tanning|wellness/, layout: "split", font: "serif", art: "flower", colors: ["peach", "lagoon", "berry", "mint"],
    headline: "An hour that's all yours.", intro: "Take a break from the day{in}. Call to find a time that suits you.",
    ask: "What would feel good?", needs: [["To slow down", "Time to relax", "Leave your phone in your bag. We'll take it from there."], ["A little polish", "Finishing touches", "Small things that make you feel put together."], ["I have an event", "Special occasions", "Tell us the date, and we'll help you plan backwards."], ["It's a gift", "Gift cards", "For someone who never books it for themselves."]],
    offerTitle: "Treat yourself", offers: ["Classic services", "Special occasions", "Care and upkeep", "Gift cards"], action: "Book a visit" },
  { match: /laundr|dry clean|clean|janitor|maid|pressure wash/, layout: "split", font: "round", art: "bubbles", colors: ["sky", "mint", "cobalt"],
    headline: "Clean. Off your list.", intro: "Tell us what needs doing and how often{in}.",
    ask: "What needs cleaning?", needs: [["The everyday mess", "Regular cleaning", "Once, weekly or somewhere in between."], ["Everything, properly", "Deep cleaning", "All the places you've been meaning to get to."], ["We're moving", "Moving in or out", "Leave it clean, or arrive to it clean."], ["It's for my business", "Offices and shops", "Around your opening hours."]],
    offerTitle: "How we can help", offers: ["Regular cleaning", "Deep cleaning", "Moving in or out", "Offices and shops"], action: "Ask for a quote" },
  { match: /taco|mexican|latin|hondur|burrito|tex-mex/, layout: "sign", font: "tall", art: "taco", colors: ["tomato", "sun", "lagoon"],
    headline: "Come hungry.", intro: "Good food and good company{in}.",
    ask: "How hungry are you?", needs: [["Just a bite", "Something quick", "In and out, and still delicious."], ["Starving", "Big plates", "Bring your appetite. Take home what's left."], ["There are lots of us", "Feeding a crowd", "Call ahead, and we'll have it ready."], ["I'm staying home", "Takeout", "Order by phone and pick it up hot."]],
    offerTitle: "On the menu", offers: ["Tacos", "House favorites", "Sides", "Sweet things", "Cold drinks"], action: "Call to order" },
  { match: /pizza/, layout: "sign", font: "tall", art: "pizza", colors: ["tomato", "forest", "sun"],
    headline: "Get it while it's hot.", intro: "Pizza{in}, for tonight or any night.",
    ask: "What's the plan?", needs: [["Pizza at home", "Takeout", "Call it in and pick it up hot."], ["Dinner out", "Eat in", "Grab a table and stay a while."], ["Feeding a team", "Big orders", "Tell us how many people and what time."], ["We can't agree", "Half and half", "Problem solved."]],
    offerTitle: "On the menu", offers: ["Classic pizzas", "House favorites", "Sides", "Drinks"], action: "Call to order" },
  { match: /barbecue|bbq|smokehouse|steak/, layout: "sign", font: "tall", art: "flame", colors: ["night", "tomato", "sun"],
    headline: "Low, slow and worth it.", intro: "Barbecue{in}. Come early, and come hungry.",
    ask: "How many are eating?", needs: [["Just me", "Plates", "One plate. Maybe two."], ["The family", "Family meals", "Enough for the table, with sides."], ["A whole party", "Catering", "Tell us the date and the headcount."], ["I'm taking it home", "By the pound", "Call ahead, so we can set it aside."]],
    offerTitle: "Off the pit", offers: ["Plates", "Sandwiches", "Sides", "Family meals", "Catering"], action: "Call to order" },
  { match: /ice cream|shaved ice|smoothie|juice|frozen/, layout: "sign", font: "round", art: "cone", colors: ["peach", "sky", "mint"],
    headline: "Something cold, something sweet.", intro: "A small treat makes a good day{in}.",
    ask: "What kind of day is it?", needs: [["A hot one", "Something cold", "You've earned it."], ["A long one", "A double", "No judgment here."], ["A birthday", "Parties", "Ask us about treats for a group."], ["Just a Tuesday", "The usual", "Best reason there is."]],
    offerTitle: "At the counter", offers: ["Favorites", "New flavors", "Cold drinks", "For groups"], action: "Come and see us" },
  { match: /bak|dessert|cake|donut|candy|pastr|chocol/, layout: "sign", font: "serif", art: "cake", colors: ["peach", "berry", "sky"],
    headline: "Save room for this.", intro: "Stop in for a treat{in}, or ask about your next celebration.",
    ask: "What are we celebrating?", needs: [["A birthday", "Cakes to order", "Tell us the name, the number of guests and the flavor."], ["A wedding", "Wedding cakes", "Start with your date and a few pictures."], ["It's Friday", "Treats for the office", "Be the favorite. Call ahead for a box."], ["Nothing at all", "From the counter", "Come and see what's fresh."]],
    offerTitle: "From the counter", offers: ["Fresh today", "Cakes to order", "Pastries and treats", "Coffee and drinks"], action: "Place an order" },
  { match: /coffee|cafe|café|tea /, layout: "sign", font: "serif", art: "cup", colors: ["forest", "peach", "sun"],
    headline: "Your next cup is waiting.", intro: "Come in, sit down and stay a while{in}.",
    ask: "How's your morning?", needs: [["Slow", "Stay a while", "Find a seat. There's no rush."], ["Late already", "To go", "Call ahead, and grab it on your way."], ["Hungry", "Something to eat", "Coffee is better with company."], ["I'm meeting someone", "Room to talk", "Pull two chairs together."]],
    offerTitle: "On the menu", offers: ["Coffee and espresso", "Tea and cold drinks", "Breakfast", "Something sweet"], action: "Come and see us" },
  { match: /bar\b|lounge|pub\b|brewery|taproom|winery|liquor|wine|beer/, layout: "sign", font: "tall", art: "glass", colors: ["night", "berry", "forest"],
    headline: "This one's a good one.", intro: "Easy company{in}. Come as you are.",
    ask: "What's tonight?", needs: [["Catching up", "A quiet table", "Come early for the good seats."], ["Celebrating", "Groups", "Call ahead, and we'll make room."], ["Not sure what I want", "Ask us", "Tell us what you usually like, and we'll suggest something."], ["I want to know what's on", "What's on", "Give us a call to find out."]],
    offerTitle: "What we pour", offers: ["Favorites", "Local picks", "Something new", "Without alcohol"], action: "Call us" },
  { match: /restaurant|food|grill|diner|cater|sushi|sandwich|eatery|deli\b|delicatessen|kitchen/, ...EAT },
  { match: /dent|orthodon/, layout: "split", font: "round", art: "tooth", colors: ["sky", "mint", "lagoon"],
    headline: "A reason to smile.", intro: "Dental care{in}, for new and returning patients.",
    ask: "What brings you in?", needs: [["It's been a while", "Check-ups", "No lectures. Let's see where things are."], ["Something hurts", "Tooth pain", "Call us and describe it, so we know how soon to see you."], ["I'd like a better smile", "Your smile", "Talk through the options before deciding anything."], ["I'm nervous", "Taking it slow", "Tell us. We'll go at your pace."]],
    offerTitle: "How we can help", offers: ["Check-ups", "Tooth pain", "Fillings and repairs", "Your smile"], action: "Arrange a visit" },
  { match: /health|medical|clinic|doctor|chiropr|therap|counsel|optom|pharm|physician|nurs|care facility|medicine|womens care|pulmon/, ...CARE },
  { match: /law|legal|attorney|account|tax\b|insur|financ|bookkeep|notary|loan|mortgage|trust/, layout: "split", font: "serif", art: "sign", colors: ["violet", "forest", "cobalt"],
    headline: "Before you sign, let's talk.", intro: "Clear answers{in} about where you stand and what to do next.",
    ask: "What's on your mind?", needs: [["I got a letter", "Understanding it", "Bring it in. We'll go through it in plain words."], ["I'm starting something", "Getting set up", "Get the paperwork right the first time."], ["There's a deadline", "Deadlines", "Call sooner rather than later, and tell us the date."], ["I just need advice", "A first conversation", "Tell us what's going on. We'll tell you if we can help."]],
    offerTitle: "How we can help", offers: ["A first conversation", "For individuals", "For businesses", "Paperwork and filings"], action: "Arrange a call" },
  { match: /real estate|property|apartment|realt/, layout: "split", font: "serif", art: "key", colors: ["forest", "cobalt", "peach", "sun"],
    headline: "Find the one that feels like home.", intro: "Buying, selling or renting{in}? Start with a conversation.",
    ask: "Where are you headed?", needs: [["I'm buying", "Buying", "Tell us what you need, what you'd like, and what you can't live with."], ["I'm selling", "Selling", "Find out what your place could look like to a buyer."], ["I'm renting", "Renting", "Tell us where, when and how many rooms."], ["I'm only curious", "Your home's value", "Ask us. There's no commitment."]],
    offerTitle: "How we can help", offers: ["Buying", "Selling", "Renting", "Looking after a property"], action: "Get in touch" },
  { match: /pet|dog|cat |animal|veterin|groom|kennel|horse/, ...PETS },
  { match: /gym|fitness|yoga|martial|dance|sport or|pilates|boxing|trainer|driving range|recreation/, layout: "poster", font: "tall", art: "dumbbell", colors: ["sun", "night", "cobalt", "violet"],
    headline: "Show up. We'll do the rest.", intro: "Whatever your starting point, there's a place for you{in}.",
    ask: "Where are you starting?", needs: [["From zero", "Beginners", "Everyone in the room had a first day too."], ["I used to train", "Getting back", "Start lighter than you want to. It comes back."], ["I have a goal", "One to one", "Tell us what it is and when it's for."], ["I need company", "Classes", "It's harder to skip when someone's expecting you."]],
    offerTitle: "Train with us", offers: ["Classes", "One to one", "Open sessions", "Beginners"], action: "Try a session" },
  { match: /child|day ?care|preschool|tutor|kids|educational camp/, layout: "split", font: "round", art: "kite", colors: ["sky", "sun", "mint"],
    headline: "Room to learn. Room to play.", intro: "Come and meet us{in}, and see if it feels right.",
    ask: "Tell us about them.", needs: [["They're little", "First days", "Come together the first time, and stay as long as you need."], ["They're full of energy", "Active days", "Plenty to do, and people to do it with."], ["They need some help", "Extra support", "Tell us what's hard, and what they love."], ["We're only looking", "Visits", "See the place, ask questions, take your time."]],
    offerTitle: "What we offer", offers: ["Getting started", "Weekday programs", "One-to-one help", "Family visits"], action: "Arrange a visit" },
  { match: /photo|videogr|film/, layout: "split", font: "serif", art: "camera", colors: ["night", "peach", "lagoon"],
    headline: "Keep this one.", intro: "Photography{in} for the days you'll want to remember.",
    ask: "What are we photographing?", needs: [["A wedding", "Weddings", "Tell us the date, the place and the moments that matter most."], ["My family", "Families", "Nobody has to sit still."], ["My business", "Business", "People, products and places, looking their best."], ["An event", "Events", "Let us know when it starts and what not to miss."]],
    offerTitle: "We photograph", offers: ["Weddings", "Families", "Business", "Events"], action: "Check a date" },
  { match: /music|record|dj\b|instrument/, layout: "poster", font: "tall", art: "note", colors: ["violet", "tomato", "night"],
    headline: "Turn it up, {city}.", intro: "Music lives here. Come and hear for yourself.",
    ask: "What are you here for?", needs: [["To listen", "What's on", "Call to find out what's coming up."], ["To play", "For musicians", "Tell us what you play and what you need."], ["To learn", "Getting started", "Any age is a good age to begin."], ["To plan something", "Bookings", "Give us a date and an idea."]],
    offerTitle: "In the room", offers: ["What's on", "For musicians", "Bookings", "Getting started"], action: "Call us" },
  { match: /event|party|wedding|venue|bridal|bartend|entertainment|lounge/, layout: "sign", font: "serif", art: "balloons", colors: ["berry", "sun", "violet", "peach"],
    headline: "Let's make a day of it.", intro: "Tell us what you're planning{in}, and when.",
    ask: "What's the occasion?", needs: [["We're getting married", "Weddings", "Congratulations. Start with the date and the guest list."], ["Someone's turning something", "Birthdays", "One or one hundred, we'd love to help."], ["The whole family's coming", "Gatherings", "Tell us how many, and leave some room for extras."], ["It's for work", "Company events", "Something people will really want to go to."]],
    offerTitle: "We're here for", offers: ["Weddings", "Birthdays", "Gatherings", "Company events"], action: "Check a date" },
  { match: /hotel|motel|lodg|inn\b|bed and|cabin|campground|resort|rv park|travel/, ...STAY },
  { match: /farm|agricult|ranch|orchard|feed|produce|poultry/, layout: "sign", font: "serif", art: "leaf", colors: ["forest", "sun", "tomato"],
    headline: "Grown close to home.", intro: "Find out what's in season{in}, and how to buy from us.",
    ask: "What are you looking for?", needs: [["Something fresh", "In season now", "It changes every week. Call to find out."], ["Enough for the freezer", "Bigger orders", "Tell us how much, and we'll see what we can do."], ["A day out", "Visits", "Ask first, so we know you're coming."], ["It's for my kitchen", "Restaurants and shops", "Let's talk about what you need and when."]],
    offerTitle: "From the farm", offers: ["In season now", "Orders", "Visits", "For businesses"], action: "Get in touch" },
  { match: /grocery|supermarket|convenience/, layout: "sign", font: "round", art: "basket", colors: ["forest", "sun", "tomato"],
    headline: "What's for dinner?", intro: "Everyday food, close by{in}.",
    ask: "What's on your list?", needs: [["The basics", "Everyday essentials", "In, out and home again."], ["Something fresh", "Fresh food", "Come and see what's in today."], ["Something hard to find", "Special requests", "Ask us. If we don't have it, we may be able to get it."], ["I forgot the list", "A little help", "Tell us what you're cooking."]],
    offerTitle: "On the shelves", offers: ["Fresh food", "Everyday essentials", "Snacks and drinks", "Special requests"], action: "Call the store" },
  { match: /sew|alteration|tailor|fabric|craft|upholster/, layout: "split", font: "serif", art: "thread", colors: ["berry", "cobalt", "mint"],
    headline: "Made to fit.", intro: "Careful work by hand{in}. Bring it in and show us.",
    ask: "What needs a stitch?", needs: [["It doesn't fit", "Alterations", "Bring the shoes you'll wear with it."], ["It's torn", "Repairs", "Don't throw it away yet."], ["I have an idea", "Made to order", "A sketch, a picture or a good description will do."], ["I'm making it myself", "Materials and advice", "Tell us about the project."]],
    offerTitle: "At the table", offers: ["Alterations", "Repairs", "Made to order", "Advice"], action: "Get in touch" },
  { match: /print|sign making|graphic|marketing|advertis|t shirt|design|art\b|art /, layout: "poster", font: "round", art: "brush", colors: ["sun", "violet", "tomato"],
    headline: "Make them look twice.", intro: "Print and design{in}. Bring an idea, even a rough one.",
    ask: "What are we making?", needs: [["Something to wear", "Shirts and clothing", "Tell us how many, which sizes and when you need them."], ["Something to hang up", "Signs and banners", "Tell us where it's going, so it reads from far enough away."], ["I only have an idea", "Design", "That's enough to begin with."], ["I need it soon", "Tight deadlines", "Call us with the date, and we'll be straight with you."]],
    offerTitle: "What we make", offers: ["Print", "Clothing", "Signs", "Design"], action: "Start a project" },
  { match: /jewel|watch/, layout: "sign", font: "serif", art: "ring", colors: ["night", "violet", "peach"],
    headline: "Small things, kept forever.", intro: "Jewelry{in} for the moments that matter.",
    ask: "What's the moment?", needs: [["I'm going to ask", "Engagement rings", "Your secret is safe with us."], ["An anniversary", "Gifts", "Tell us about them, and we'll help you choose."], ["It's broken", "Repairs", "Bring it in and let us take a look."], ["It was my grandmother's", "Family pieces", "We'll talk about how to keep it, wear it or change it."]],
    offerTitle: "In the case", offers: ["Rings", "Gifts", "Repairs", "Family pieces"], action: "Call the shop" },
  { match: /furniture|antique|second hand|thrift|home goods|mattress|consign/, layout: "sign", font: "serif", art: "chair", colors: ["forest", "tomato", "sun", "lagoon"],
    headline: "Good finds. Come and look.", intro: "A shop{in} that's worth the stop.",
    ask: "What are you hunting for?", needs: [["Somewhere to sit", "Furniture", "Try it. That's what it's there for."], ["Something with a story", "One of a kind", "When it's gone, it's gone."], ["A gift", "Gifts", "Tell us who it's for."], ["I have things to sell", "Selling to us", "Call first, and tell us what you've got."]],
    offerTitle: "On the floor", offers: ["New in", "Furniture", "One of a kind", "Gifts"], action: "Call the shop" },
  { match: /cloth|boutique|fashion|shoe|apparel/, ...CLOTHES },
  { match: /shop|store|market|retail|gift|suppl|dealer/, ...SHOP },
  { match: /machine|metal|weld|fabricat|sandblast|industr|wholesal|manufactur/, ...METAL },
  { match: /paint/, layout: "poster", font: "round", art: "brush", colors: ["tomato", "sun", "cobalt", "lagoon"],
    headline: "Fresh paint changes everything.", intro: "Inside and out{in}. Tell us about the rooms you'd like to love again.",
    ask: "What are we painting?", needs: [["One room", "Interiors", "Pick a color, or ask us to help."], ["The whole house", "Exteriors", "Best planned around the weather."], ["It's peeling", "Prep and repairs", "Good paint starts with what's underneath."], ["It's a business", "Shops and offices", "Around your hours, so you can stay open."]],
    offerTitle: "What we do", offers: ["Interiors", "Exteriors", "Prep and repairs", "Color advice"], action: "Ask for a quote" },
  { match: /contract|construct|build|remodel|floor|carpent|concrete|fenc|handyman|home service|home improvement|mason|cabinet|window|door|repair|pest|mov(er|ing)|install|til(e|ing)|granite|storage/, layout: "poster", font: "wide", art: "house", colors: ["cobalt", "sun", "forest", "tomato"],
    headline: "Work you can stand on.", intro: "Tell us about the job{in}, big or small, and we'll talk it through.",
    ask: "What's the job?", needs: [["Something's broken", "Repairs", "Send us the details, and we'll tell you what it takes."], ["We want to change a room", "Remodels", "Start with what isn't working now."], ["We're building new", "New projects", "Bring your plans, even if they're on a napkin."], ["I need a price", "Quotes", "Tell us the size, the place and when you'd like it done."]],
    offerTitle: "What we do", offers: ["Repairs", "New projects", "Upgrades and finishing", "Advice and quotes"], action: "Ask for a quote" },
];
const ANY: Theme = { match: /./, ...HELLO };

// "pet" should match "Pet groomer" but not "Carpet store".
const atWordStart = (r: RegExp) => new RegExp(`\\b(?:${r.source})`);
const themeFor = (category: string) => THEMES.find((t) => atWordStart(t.match).test(`${category} `.toLowerCase())) ?? ANY;

export function designFor(b: Business): Design {
  const { match: _, colors, ...theme } = themeFor(b.category);
  const fill = (s: string) => s.replace("{in}", b.city ? ` in ${b.city}` : "").replace("{city}", b.city || "friend");
  // The same business always gets the same design, and neighbours in one trade get different ones.
  const pick = [...b.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return { ...theme, colors: PALETTES[colors[pick % colors.length]], flip: (pick >>> 5) % 2 === 1, headline: fill(theme.headline), intro: fill(theme.intro) };
}
