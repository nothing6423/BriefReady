// Word lists used by the rule engine. All of them are written for website requests in English.

export interface FeatureDef {
  id: string
  label: string
  pattern: string
  /** Pass/fail sentence. "___" marks a detail that only the client can supply. */
  check: string
}

export const FEATURES: FeatureDef[] = [
  { id: 'contact-form', label: 'Contact form', pattern: 'contact[- ]?forms?|(?:enquiry|inquiry) forms?', check: 'A visitor can submit the contact form and the message reaches ___.' },
  { id: 'blog', label: 'Blog', pattern: 'blogs?|news section', check: 'An editor can publish a post and visitors can read it. Posts are added by ___.' },
  { id: 'gallery', label: 'Photo gallery', pattern: '(?:photo |image )?galler(?:y|ies)', check: 'The gallery shows ___ images and each one opens clearly on phone and desktop.' },
  { id: 'store', label: 'Online store', pattern: 'online (?:store|shop|selling)|e-?commerce|web ?shop|sell(?:ing)? [\\w ]{0,20}?online', check: 'A visitor can find a product and order it. Number of products at launch: ___.' },
  { id: 'cart', label: 'Shopping cart', pattern: '(?:shopping )?cart|checkout', check: 'A visitor can add items, change quantities and complete checkout.' },
  { id: 'payment', label: 'Online payment', pattern: '(?:online )?payments?(?: gateway)?|pay online|upi|razorpay|stripe|paypal', check: 'A test payment succeeds and a failed payment shows a clear message. Payment provider: ___.' },
  { id: 'booking', label: 'Booking / appointments', pattern: '(?:online |table )?(?:bookings?|reservations?)(?: system| form)?|appointments?|book (?:a |an )?(?:table|slot|appointment)s?(?: online)?', check: 'A visitor can book a slot and ___ is notified.' },
  { id: 'ordering', label: 'Online ordering', pattern: 'online ordering|order(?:ing)? (?:form|system|online)|place orders?', check: 'A visitor can place an order and it reaches ___.' },
  { id: 'login', label: 'User login', pattern: 'log ?-?ins?|sign[- ]?(?:in|up)|user accounts?|member(?:ship)? area', check: 'A user can create an account, sign in and sign out. Who may register: ___.' },
  { id: 'admin', label: 'Admin panel', pattern: 'admin (?:panel|dashboard|area|page)|dashboard|cms|content management', check: 'An admin can update ___ without editing code.' },
  { id: 'search', label: 'Search', pattern: 'search (?:bar|box|option|feature|function)', check: 'Searching for a known item returns it. Searchable content: ___.' },
  { id: 'newsletter', label: 'Newsletter sign-up', pattern: 'news ?letters?(?: sign[- ]?up)?|email subscription', check: 'A visitor can subscribe and the address is saved in ___.' },
  { id: 'map', label: 'Map / location', pattern: 'google maps?|(?:location )?maps?|directions', check: 'The map shows the correct address: ___.' },
  { id: 'social', label: 'Social media links', pattern: 'social (?:media )?(?:links?|icons?|buttons?)|instagram(?: (?:link|feed))?|facebook(?: (?:link|page))?', check: 'Each social link opens the correct profile: ___.' },
  { id: 'whatsapp', label: 'WhatsApp button', pattern: 'whats ?app (?:button|chat|link|icon|ordering)', check: 'The WhatsApp button opens a chat with ___.' },
  { id: 'chat', label: 'Live chat', pattern: 'live[- ]chat|chat ?bot', check: 'A visitor can send a chat message and ___ replies.' },
  { id: 'testimonials', label: 'Testimonials / reviews', pattern: 'testimonials?|(?:customer )?reviews', check: 'Testimonials supplied by ___ are shown with permission.' },
  { id: 'faq', label: 'FAQ section', pattern: 'faqs?', check: 'The FAQ answers the questions supplied by ___.' },
  { id: 'menu', label: 'Menu (food or services)', pattern: '(?<!navigation |nav |drop[- ]?down |hamburger )menu(?! bar)', check: 'All menu items and prices supplied by ___ are shown correctly.' },
  { id: 'prices', label: 'Price list', pattern: 'price ?list|pricing (?:table|section)', check: 'Every price matches the list supplied by ___.' },
  { id: 'multilingual', label: 'Multiple languages', pattern: 'multi[- ]?lingual|multiple languages|bilingual|(?:in )?(?:both )?(?:english and hindi|hindi and english)', check: 'A visitor can switch language on every page. Languages: ___.' },
  { id: 'mobile', label: 'Works on mobile', pattern: 'mobile[- ](?:friendly|responsive|version)|responsive|(?:work|look|open)s? (?:well |good )?on (?:mobiles?|phones?)', check: 'Every page is usable on a phone screen without sideways scrolling.' },
  { id: 'seo', label: 'Search engine visibility (SEO)', pattern: 'seo|show(?:s|ing)? (?:up )?on google|google ranking', check: 'Pages have titles and descriptions. Target search words: ___.' },
  { id: 'analytics', label: 'Visitor analytics', pattern: '(?:google )?analytics|visitor (?:count|tracking|stats)', check: 'A test visit appears in the analytics report seen by ___.' },
  { id: 'events', label: 'Events calendar', pattern: 'events? (?:calendar|section|listing)', check: 'Upcoming events are listed and can be updated by ___.' },
  { id: 'downloads', label: 'Downloadable files', pattern: 'download(?:able)?(?: section| files?| brochure| catalog(?:ue)?)|brochure download', check: 'Each file downloads and opens correctly. Files: ___.' },
  { id: 'donate', label: 'Donations', pattern: 'donat(?:e|ion)s?(?: button| page)?', check: 'A test donation succeeds and ___ receives it.' },
]

export const PAGE_NAMES = ['home', 'about us', 'about', 'contact us', 'contact', 'services', 'products', 'team', 'pricing', 'portfolio', 'careers', 'projects']

export interface VagueDef {
  id: string
  pattern: string
  topic: 'design' | 'deadline' | 'features' | 'pages'
  options: string[]
}

export const VAGUE: VagueDef[] = [
  { id: 'modern', pattern: 'modern|latest (?:design|style)|trendy', topic: 'design', options: ['Clean layout, few colours, large photos', 'Bold colours with animation and scroll effects', 'Similar to a website you will share a link to'] },
  { id: 'simple', pattern: 'simple|basic|minimal(?:ist(?:ic)?)?', topic: 'design', options: ['One page with only the essential information', 'A few pages with a plain, uncluttered design', 'Full features, but very easy to use'] },
  { id: 'professional', pattern: 'professional|corporate', topic: 'design', options: ['Formal: neutral colours and structured layout', 'Friendly but polished, with real photos of your team', 'Similar to a business website you will share'] },
  { id: 'attractive', pattern: 'attractive|beautiful|nice|good[- ]looking|cool|awesome|stylish|catchy|eye[- ]catching|unique|fancy|elegant|premium|classy|great design', topic: 'design', options: ['Large photos and lots of space', 'Bright colours and playful elements', 'Dark, rich colours with a luxury feel'] },
  { id: 'userfriendly', pattern: 'user[- ]friendly|easy to (?:use|navigate)|intuitive', topic: 'design', options: ['Visitors find contact details in one click', 'Large text and buttons for all ages', 'You can update content yourself'] },
  { id: 'dynamic', pattern: 'dynamic|interactive', topic: 'features', options: ['Content you can edit yourself', 'Animations and effects', 'Forms or tools that visitors use'] },
  { id: 'fast', pattern: 'fast(?![- ]?food)|smooth', topic: 'design', options: ['Pages open quickly on mobile data', 'You want it delivered soon', 'Animations should feel smooth'] },
  { id: 'urgent', pattern: 'asap|a\\.s\\.a\\.p\\.?|as soon as possible|quickly|quick|soon|urgent(?:ly)?|immediately|in no time', topic: 'deadline', options: ['Within 1 week', 'Within 2 to 4 weeks', 'There is a fixed date (please share it)'] },
  { id: 'fewpages', pattern: '(?:a )?(?:few|some|several|couple of|multiple) pages', topic: 'pages', options: ['1 page', '3 to 5 pages', '6 or more pages (please list them)'] },
]

/** Words that mean the client has not committed. */
export const HEDGE = /\b(?:maybe|may be|perhaps|possibly|might|could(?! you)|if possible|if (?:the )?budget|if we can|optional(?:ly)?|not (?:too )?sure|unsure|or something|i think|i guess|probably|would be nice|nice to have|later on|at a later|in future|phase (?:2|two)|tbd|to be decided|haven'?t decided|not decided|thinking (?:of|about)|may (?:also |need|want|add|have|include)|or not|if needed|if required|kind of|sort of)\b/i

/** Words that do not count as unreviewed content. */
export const STOPWORDS = new Set(
  ('a an the and or but so also plus with without for of to in on at by from as is are be been am was it its this that these those i we you he she they me us our my your his her their ' +
    'need needs needed want wants wanted would like please kindly can could will shall should must have has had having do does did make makes build create develop design get got give add include includes ' +
    'website websites web site sites webpage page pages new one some any all just only very really more most lot also too there here then than when where which what who how ' +
    'hi hello hey dear sir madam thanks thank regards cheers team buddy bro looking look required require requirement requirements something thing things stuff etc yes no not ' +
    'bhai yaar ji ek hai hain ko ka ki ke liye wala wali hona chahiye online go live required should able let lets let\'s im i\'m we\'re we\'ll i\'ll it\'s don\'t dont them if possible maybe perhaps sure think name called feature features section option').split(' '),
)
