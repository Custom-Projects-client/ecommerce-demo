import type { Gender } from '@prisma/client';
import type { Metal, Shape } from '../../src/modules/media/media.js';

/** All seeded customers share this password (documented in README). */
export const DEMO_PASSWORD = 'Swarnika@123';

/** Indicative per-gram rates (₹, GST-exclusive) used to derive realistic prices. */
export const RATE_PER_GRAM: Record<string, number> = {
  '24K': 11_400,
  '22K': 10_450,
  '18K': 8_550,
  '14K': 6_650,
  '925': 135,
};

export interface CategoryDef {
  name: string;
  slug: string;
  description: string;
  shape: Shape;
  metal: Metal;
  featured: boolean;
  variantKind: 'ring' | 'purity' | 'bangle' | 'chain' | 'anklet' | 'coin' | 'silver';
  gender: Gender;
  /** [min, max] gross weight in grams */
  weight: [number, number];
  products: { name: string; metal?: string; stone?: string; gender?: Gender; shape?: Shape }[];
}

export const BRANDS = [
  { name: 'Swarnika Signature', slug: 'swarnika-signature', description: 'Our house label: hallmarked gold with heritage-inspired craftsmanship.' },
  { name: 'Aarohi', slug: 'aarohi', description: 'Lightweight, modern everyday jewellery for the working woman.' },
  { name: 'Kanchan Heritage', slug: 'kanchan-heritage', description: 'Temple and antique finishes inspired by South Indian traditions.' },
  { name: 'Noor Diamonds', slug: 'noor-diamonds', description: 'IGI-certified diamonds set in 18K gold.' },
  { name: 'Vriksha', slug: 'vriksha', description: 'Nature-inspired motifs — leaves, vines and blossoms in gold.' },
  { name: 'Tara Silver', slug: 'tara-silver', description: 'Oxidised and sterling 925 silver for every day and every festival.' },
  { name: 'Meher', slug: 'meher', description: 'Bridal and occasion jewellery with polki, kundan and meenakari.' },
  { name: 'Rudra Men', slug: 'rudra-men', description: 'Bold kadas, chains and rings designed for men.' },
  { name: 'Chandni', slug: 'chandni', description: 'Playful, colourful pieces for kids and teens.' },
  { name: 'Nakshatra', slug: 'nakshatra', description: 'Gemstone jewellery with rubies, emeralds and sapphires.' },
] as const;

export const CATEGORIES: CategoryDef[] = [
  {
    name: 'Rings', slug: 'rings', shape: 'ring', metal: 'yellow-gold', featured: true, variantKind: 'ring', gender: 'WOMEN', weight: [2.2, 6.5],
    description: 'Solitaires, cocktail rings and everyday bands in gold and diamond.',
    products: [
      { name: 'Lotus Bloom Diamond Ring', metal: 'Yellow Gold', stone: 'Diamond' },
      { name: 'Classic Solitaire Engagement Ring', metal: 'White Gold', stone: 'Diamond' },
      { name: 'Rani Pink Cocktail Ring', metal: 'Rose Gold', stone: 'Ruby' },
      { name: 'Infinity Twist Band', metal: 'Yellow Gold' },
      { name: 'Emerald Halo Ring', metal: 'Yellow Gold', stone: 'Emerald' },
      { name: 'Petite Heart Promise Ring', metal: 'Rose Gold', stone: 'Diamond' },
      { name: 'Royal Navratna Ring', metal: 'Yellow Gold', stone: 'Navratna' },
    ],
  },
  {
    name: 'Earrings', slug: 'earrings', shape: 'earrings', metal: 'yellow-gold', featured: true, variantKind: 'purity', gender: 'WOMEN', weight: [2.5, 12],
    description: 'Studs, jhumkas, drops and chandbalis for every occasion.',
    products: [
      { name: 'Temple Jhumka Earrings', metal: 'Yellow Gold' },
      { name: 'Diamond Cluster Studs', metal: 'White Gold', stone: 'Diamond' },
      { name: 'Chandbali Pearl Drops', metal: 'Yellow Gold', stone: 'Pearl' },
      { name: 'Teardrop Ruby Danglers', metal: 'Rose Gold', stone: 'Ruby' },
      { name: 'Everyday Gold Hoops', metal: 'Yellow Gold' },
      { name: 'Floral Kundan Studs', metal: 'Yellow Gold', stone: 'Kundan' },
      { name: 'Sapphire Drop Earrings', metal: 'White Gold', stone: 'Sapphire' },
    ],
  },
  {
    name: 'Necklaces', slug: 'necklaces', shape: 'necklace', metal: 'yellow-gold', featured: true, variantKind: 'purity', gender: 'WOMEN', weight: [14, 48],
    description: 'Chokers, haarams and statement necklaces crafted for celebrations.',
    products: [
      { name: 'Lakshmi Temple Haaram', metal: 'Yellow Gold' },
      { name: 'Polki Bridal Choker', metal: 'Yellow Gold', stone: 'Polki' },
      { name: 'Diamond Tennis Necklace', metal: 'White Gold', stone: 'Diamond' },
      { name: 'Mango Mala Necklace', metal: 'Yellow Gold' },
      { name: 'Emerald Drop Necklace Set', metal: 'Yellow Gold', stone: 'Emerald' },
      { name: 'Minimal Bar Necklace', metal: 'Rose Gold' },
      { name: 'Kasu Coin Necklace', metal: 'Yellow Gold' },
    ],
  },
  {
    name: 'Pendants', slug: 'pendants', shape: 'pendant', metal: 'yellow-gold', featured: true, variantKind: 'purity', gender: 'WOMEN', weight: [1.5, 6],
    description: 'Pendants and charms to wear alone or layered.',
    products: [
      { name: 'Om Gold Pendant', metal: 'Yellow Gold', gender: 'UNISEX' },
      { name: 'Evil Eye Diamond Pendant', metal: 'White Gold', stone: 'Diamond' },
      { name: 'Ganesha Pendant', metal: 'Yellow Gold', gender: 'UNISEX' },
      { name: 'Heart Locket Pendant', metal: 'Rose Gold' },
      { name: 'Solitaire Drop Pendant', metal: 'White Gold', stone: 'Diamond' },
      { name: 'Initial Letter Pendant', metal: 'Yellow Gold', gender: 'UNISEX' },
      { name: 'Peacock Meenakari Pendant', metal: 'Yellow Gold', stone: 'Meenakari' },
    ],
  },
  {
    name: 'Bangles', slug: 'bangles', shape: 'bangle', metal: 'yellow-gold', featured: true, variantKind: 'bangle', gender: 'WOMEN', weight: [8, 28],
    description: 'Traditional and contemporary bangles, sold singly or in pairs.',
    products: [
      { name: 'Antique Nakshi Bangle', metal: 'Yellow Gold' },
      { name: 'Diamond Studded Bangle', metal: 'White Gold', stone: 'Diamond' },
      { name: 'Kada Style Ruby Bangle', metal: 'Yellow Gold', stone: 'Ruby' },
      { name: 'Twisted Rope Bangle Pair', metal: 'Yellow Gold' },
      { name: 'Slim Daily Wear Bangle', metal: 'Rose Gold' },
      { name: 'Meenakari Bridal Bangle', metal: 'Yellow Gold', stone: 'Meenakari' },
      { name: 'Filigree Openwork Bangle', metal: 'Yellow Gold' },
    ],
  },
  {
    name: 'Bracelets', slug: 'bracelets', shape: 'bracelet', metal: 'rose-gold', featured: false, variantKind: 'purity', gender: 'WOMEN', weight: [4, 14],
    description: 'Chain, charm and tennis bracelets that work from desk to dinner.',
    products: [
      { name: 'Diamond Tennis Bracelet', metal: 'White Gold', stone: 'Diamond' },
      { name: 'Charm Link Bracelet', metal: 'Rose Gold' },
      { name: 'Evil Eye Chain Bracelet', metal: 'Yellow Gold', stone: 'Enamel' },
      { name: 'Butterfly Flex Bracelet', metal: 'Rose Gold', stone: 'Diamond' },
      { name: 'Classic Box Chain Bracelet', metal: 'Yellow Gold', gender: 'UNISEX' },
      { name: 'Pearl Station Bracelet', metal: 'Yellow Gold', stone: 'Pearl' },
      { name: 'Sapphire Line Bracelet', metal: 'White Gold', stone: 'Sapphire' },
    ],
  },
  {
    name: 'Chains', slug: 'chains', shape: 'chain', metal: 'yellow-gold', featured: false, variantKind: 'chain', gender: 'UNISEX', weight: [5, 25],
    description: 'Rope, box, Singapore and curb chains in multiple lengths.',
    products: [
      { name: 'Singapore Twist Chain', metal: 'Yellow Gold' },
      { name: 'Rope Chain', metal: 'Yellow Gold' },
      { name: 'Box Link Chain', metal: 'Yellow Gold' },
      { name: 'Cuban Curb Chain', metal: 'Yellow Gold', gender: 'MEN' },
      { name: 'Delicate Cable Chain', metal: 'Rose Gold', gender: 'WOMEN' },
      { name: 'Wheat Chain', metal: 'Yellow Gold' },
      { name: 'Figaro Chain', metal: 'White Gold' },
    ],
  },
  {
    name: 'Mangalsutras', slug: 'mangalsutras', shape: 'mangalsutra', metal: 'yellow-gold', featured: true, variantKind: 'purity', gender: 'WOMEN', weight: [6, 18],
    description: 'Traditional and modern mangalsutras with black-bead chains.',
    products: [
      { name: 'Classic Vati Mangalsutra', metal: 'Yellow Gold' },
      { name: 'Diamond Pendant Mangalsutra', metal: 'Yellow Gold', stone: 'Diamond' },
      { name: 'Short Modern Mangalsutra', metal: 'Rose Gold', stone: 'Diamond' },
      { name: 'Double Line Mangalsutra', metal: 'Yellow Gold' },
      { name: 'Solitaire Mangalsutra Bracelet', metal: 'Yellow Gold', stone: 'Diamond' },
      { name: 'Maharashtrian Wati Mangalsutra', metal: 'Yellow Gold' },
      { name: 'Floral Mangalsutra', metal: 'Yellow Gold', stone: 'Ruby' },
    ],
  },
  {
    name: 'Nose Pins', slug: 'nose-pins', shape: 'nosepin', metal: 'yellow-gold', featured: false, variantKind: 'purity', gender: 'WOMEN', weight: [0.3, 1.2],
    description: 'Dainty nose pins and nath rings in gold and diamond.',
    products: [
      { name: 'Single Diamond Nose Pin', metal: 'Yellow Gold', stone: 'Diamond' },
      { name: 'Floral Cluster Nose Pin', metal: 'Yellow Gold', stone: 'Diamond' },
      { name: 'Ruby Dot Nose Pin', metal: 'Rose Gold', stone: 'Ruby' },
      { name: 'Maharashtrian Pearl Nath', metal: 'Yellow Gold', stone: 'Pearl' },
      { name: 'Minimal Gold Nose Ring', metal: 'Yellow Gold' },
      { name: 'Star Diamond Nose Pin', metal: 'White Gold', stone: 'Diamond' },
    ],
  },
  {
    name: 'Anklets', slug: 'anklets', shape: 'anklet', metal: 'silver', featured: false, variantKind: 'anklet', gender: 'WOMEN', weight: [18, 60],
    description: 'Sterling silver payal and anklets with ghungroo charms.',
    products: [
      { name: 'Ghungroo Silver Payal Pair', metal: 'Silver' },
      { name: 'Oxidised Tribal Anklet Pair', metal: 'Silver' },
      { name: 'Minimal Chain Anklet', metal: 'Silver' },
      { name: 'Bridal Heavy Payal Pair', metal: 'Silver' },
      { name: 'Evil Eye Silver Anklet', metal: 'Silver', stone: 'Enamel' },
      { name: 'Leaf Motif Silver Anklet', metal: 'Silver' },
      { name: 'Kids Silver Payal Pair', metal: 'Silver', gender: 'KIDS' },
    ],
  },
  {
    name: 'Maang Tikka', slug: 'maang-tikka', shape: 'tikka', metal: 'yellow-gold', featured: false, variantKind: 'purity', gender: 'WOMEN', weight: [3, 10],
    description: 'Bridal and festive maang tikkas with pearls and kundan.',
    products: [
      { name: 'Kundan Bridal Maang Tikka', metal: 'Yellow Gold', stone: 'Kundan' },
      { name: 'Temple Chandra Tikka', metal: 'Yellow Gold' },
      { name: 'Pearl Drop Maang Tikka', metal: 'Yellow Gold', stone: 'Pearl' },
      { name: 'Polki Borla Tikka', metal: 'Yellow Gold', stone: 'Polki' },
      { name: 'Emerald Matha Patti', metal: 'Yellow Gold', stone: 'Emerald' },
      { name: 'Minimal Festive Tikka', metal: 'Rose Gold' },
    ],
  },
  {
    name: "Men's Collection", slug: 'mens-collection', shape: 'kada', metal: 'yellow-gold', featured: true, variantKind: 'purity', gender: 'MEN', weight: [6, 40],
    description: 'Kadas, signet rings, bracelets and chains designed for men.',
    products: [
      { name: 'Royal Sher Kada', metal: 'Yellow Gold' },
      { name: 'Onyx Signet Ring', metal: 'Yellow Gold', stone: 'Onyx', shape: 'signet' },
      { name: 'Matte Finish Gents Bracelet', metal: 'Yellow Gold', shape: 'bracelet' },
      { name: 'Rudraksha Gold Kada', metal: 'Yellow Gold', stone: 'Rudraksha' },
      { name: 'Initial Signet Ring', metal: 'Yellow Gold', shape: 'signet' },
      { name: 'Diamond Accent Gents Ring', metal: 'White Gold', stone: 'Diamond', shape: 'signet' },
    ],
  },
  {
    name: "Kids' Collection", slug: 'kids-collection', shape: 'bracelet', metal: 'yellow-gold', featured: false, variantKind: 'purity', gender: 'KIDS', weight: [1.5, 6],
    description: 'Safe, lightweight gold for little ones — nazariya, studs and chains.',
    products: [
      { name: 'Baby Nazariya Bracelet', metal: 'Yellow Gold', stone: 'Black Bead' },
      { name: 'Butterfly Kids Studs', metal: 'Yellow Gold', shape: 'earrings' },
      { name: 'Star Charm Kids Chain', metal: 'Yellow Gold', shape: 'chain' },
      { name: 'Teddy Bear Pendant', metal: 'Rose Gold', shape: 'pendant' },
      { name: 'Hello Moon Kids Bangle', metal: 'Yellow Gold', shape: 'bangle' },
      { name: 'Rainbow Enamel Ring', metal: 'Yellow Gold', stone: 'Enamel', shape: 'ring' },
    ],
  },
  {
    name: 'Silver Gifts', slug: 'silver-gifts', shape: 'diya', metal: 'silver', featured: false, variantKind: 'silver', gender: 'UNISEX', weight: [25, 180],
    description: 'Silver pooja articles, idols and keepsakes for gifting.',
    products: [
      { name: 'Silver Pooja Diya', metal: 'Silver' },
      { name: 'Silver Kumkum Box', metal: 'Silver' },
      { name: 'Silver Akhand Jyot', metal: 'Silver' },
      { name: 'Silver Coin Gift Set', metal: 'Silver', shape: 'coin' },
      { name: 'Silver Baby Bowl and Spoon', metal: 'Silver' },
      { name: 'Silver Lakshmi Charan Paduka', metal: 'Silver' },
      { name: 'Silver Rakhi Bracelet', metal: 'Silver', shape: 'bracelet' },
    ],
  },
  {
    name: 'Gold Coins', slug: 'gold-coins', shape: 'coin', metal: 'yellow-gold', featured: true, variantKind: 'coin', gender: 'UNISEX', weight: [1, 10],
    description: 'BIS hallmarked 24K and 22K coins in tamper-proof packaging.',
    products: [
      { name: 'Lakshmi 24K Gold Coin' },
      { name: 'Ganesha 24K Gold Coin' },
      { name: 'Plain 24K Gold Coin' },
      { name: 'Om 22K Gold Coin' },
      { name: 'Akshaya Tritiya Special Coin' },
      { name: 'Wedding Blessings Gold Coin' },
    ],
  },
];

export const CUSTOMERS: [string, string][] = [
  ['Priya', 'Sharma'], ['Aarav', 'Patel'], ['Ananya', 'Iyer'], ['Rohan', 'Mehta'], ['Kavya', 'Reddy'],
  ['Arjun', 'Nair'], ['Sneha', 'Kulkarni'], ['Vikram', 'Singh'], ['Meera', 'Krishnan'], ['Aditya', 'Joshi'],
  ['Ishita', 'Banerjee'], ['Karthik', 'Subramanian'], ['Pooja', 'Agarwal'], ['Rahul', 'Verma'], ['Divya', 'Menon'],
  ['Siddharth', 'Rao'], ['Neha', 'Gupta'], ['Manish', 'Desai'], ['Lakshmi', 'Venkatesh'], ['Harsh', 'Malhotra'],
  ['Shreya', 'Chatterjee'], ['Nikhil', 'Pillai'], ['Riya', 'Kapoor'], ['Amit', 'Shetty'], ['Tanvi', 'Bhatt'],
  ['Suresh', 'Gowda'], ['Aishwarya', 'Hegde'], ['Varun', 'Chopra'], ['Nandini', 'Das'], ['Gaurav', 'Saxena'],
];

export const CITIES = [
  { city: 'Mumbai', state: 'Maharashtra', pincode: '400050', area: 'Bandra West', street: 'Hill Road' },
  { city: 'Bengaluru', state: 'Karnataka', pincode: '560038', area: 'Indiranagar', street: '12th Main Road' },
  { city: 'Chennai', state: 'Tamil Nadu', pincode: '600017', area: 'T. Nagar', street: 'Usman Road' },
  { city: 'New Delhi', state: 'Delhi', pincode: '110024', area: 'Lajpat Nagar II', street: 'Ring Road' },
  { city: 'Hyderabad', state: 'Telangana', pincode: '500034', area: 'Banjara Hills', street: 'Road No. 10' },
  { city: 'Pune', state: 'Maharashtra', pincode: '411004', area: 'Deccan Gymkhana', street: 'FC Road' },
  { city: 'Kolkata', state: 'West Bengal', pincode: '700019', area: 'Ballygunge', street: 'Gariahat Road' },
  { city: 'Ahmedabad', state: 'Gujarat', pincode: '380009', area: 'Navrangpura', street: 'CG Road' },
  { city: 'Jaipur', state: 'Rajasthan', pincode: '302001', area: 'C-Scheme', street: 'Ashok Marg' },
  { city: 'Kochi', state: 'Kerala', pincode: '682016', area: 'Ernakulam South', street: 'MG Road' },
  { city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226010', area: 'Gomti Nagar', street: 'Vibhuti Khand' },
  { city: 'Chandigarh', state: 'Chandigarh', pincode: '160017', area: 'Sector 17', street: 'Madhya Marg' },
  { city: 'Coimbatore', state: 'Tamil Nadu', pincode: '641002', area: 'R.S. Puram', street: 'DB Road' },
  { city: 'Indore', state: 'Madhya Pradesh', pincode: '452001', area: 'Vijay Nagar', street: 'AB Road' },
  { city: 'Bhubaneswar', state: 'Odisha', pincode: '751007', area: 'Saheed Nagar', street: 'Janpath' },
];

export const BUILDINGS = [
  'Sai Krupa Apartments', 'Lakeview Residency', 'Green Meadows', 'Shanti Niketan Society', 'Palm Grove Heights',
  'Sunrise Enclave', 'Ganga Vihar', 'Silver Oak Towers', 'Rajhans Complex', 'Gulmohar Park',
];

export const LANDMARKS = ['Near City Hospital', 'Opposite Axis Mall', 'Behind Shiv Temple', 'Next to Metro Station', 'Near Central Library'];

export const REVIEW_TITLES: Record<number, string[]> = {
  5: ['Absolutely stunning!', 'Exceeded my expectations', 'Worth every rupee', 'Beautiful craftsmanship', 'Perfect gift', 'Love it!'],
  4: ['Very pretty', 'Good quality', 'Nice design', 'Happy with the purchase', 'Lovely finish'],
  3: ['Decent', 'Okay for the price', 'Smaller than expected'],
  2: ['Not as pictured', 'Average finish'],
};

export const REVIEW_COMMENTS: Record<number, string[]> = {
  5: [
    'The finish is flawless and it looks even better in person. Got so many compliments at my cousin\'s wedding.',
    'Bought this for my mother\'s 60th birthday and she hasn\'t taken it off since. The hallmark and certificate came neatly packed.',
    'Delivery was quick and the packaging was very secure. The shine is exactly like the photos.',
    'Lightweight and comfortable for daily wear. I wear it to office every day.',
    'Gifted this to my wife on our anniversary — she loved it. Great value compared to my local jeweller.',
    'Very elegant design. The stones catch the light beautifully.',
  ],
  4: [
    'Beautiful piece, though slightly smaller than I imagined. Quality is excellent.',
    'Good craftsmanship and the purity is as promised. Delivery took a day longer than estimated.',
    'Looks premium. Would have liked a nicer gift box, but the jewellery itself is lovely.',
    'Nice and comfortable. The size guide was accurate.',
    'Pretty design and good weight for the price. Happy overall.',
  ],
  3: [
    'It is nice but the polish could have been better. Customer care was helpful though.',
    'Design is good but it is quite delicate. Handle with care.',
  ],
  2: ['The colour looked a little different from the photos. Returned it without any hassle.'],
};
