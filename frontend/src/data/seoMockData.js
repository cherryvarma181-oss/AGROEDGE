export const cropsData = [
  {
    id: 'paddy',
    name: 'Paddy',
    scientificName: 'Oryza sativa',
    description: 'Paddy is a major cereal crop and the staple food for more than half of the world\'s population.',
    priceToday: 2200,
    priceUnit: 'Quintal',
    trend: 'up',
    diseases: ['Blast', 'Brown Spot', 'Bacterial Blight'],
    products: ['fungicide-pro', 'urea', 'zinc-sulfate'],
    faq: [
      { question: 'What is the current mandi price for Paddy?', answer: 'The current mandi price for Paddy is ₹2200 per Quintal.' },
      { question: 'What is the best fertilizer for Paddy?', answer: 'Urea and DAP are highly recommended for optimal Paddy growth.' }
    ]
  },
  {
    id: 'cotton',
    name: 'Cotton',
    scientificName: 'Gossypium',
    description: 'Cotton is a soft, fluffy staple fiber that grows in a boll, or protective case, around the seeds of the cotton plants.',
    priceToday: 7500,
    priceUnit: 'Quintal',
    trend: 'down',
    diseases: ['Bollworm', 'Whitefly', 'Leaf Curl'],
    products: ['insecticide-max', 'npk-19-19-19'],
    faq: [
      { question: 'What is the price of cotton today?', answer: 'The current price of Cotton is ₹7500 per Quintal.' },
      { question: 'How to control whitefly in cotton?', answer: 'Use recommended insecticides like Diafenthiuron or Dinotefuran.' }
    ]
  }
];

export const statesData = [
  {
    id: 'andhra-pradesh',
    name: 'Andhra Pradesh',
    description: 'Andhra Pradesh is a major agricultural state in India, known as the "Rice Bowl of India".',
    topCrops: ['Paddy', 'Cotton', 'Chilli', 'Mango'],
    districts: ['vizianagaram', 'guntur', 'krishna']
  },
  {
    id: 'telangana',
    name: 'Telangana',
    description: 'Agriculture plays a pivotal role in the economy of Telangana, with Godavari and Krishna rivers flowing through the state.',
    topCrops: ['Paddy', 'Maize', 'Cotton', 'Groundnut'],
    districts: ['warangal', 'karimnagar', 'nizamabad']
  }
];

export const productsData = [
  {
    id: 'fungicide-pro',
    name: 'Vaman Fungicide Pro',
    category: 'Fungicides',
    description: 'Advanced broad-spectrum systemic fungicide for effective control of various crop diseases.',
    benefits: ['Quick action', 'Long lasting protection', 'Rainfastness'],
    dosage: '2ml per liter of water',
    suitableCrops: ['Paddy', 'Cotton', 'Chilli'],
    price: 850,
    currency: 'INR',
    rating: 4.8,
    reviews: 124
  },
  {
    id: 'urea',
    name: 'Vaman Premium Urea',
    category: 'Fertilizers',
    description: 'High quality nitrogen fertilizer for robust plant growth and greener leaves.',
    benefits: ['High nitrogen content', 'Water soluble', 'Promotes vegetative growth'],
    dosage: 'As per soil test recommendations',
    suitableCrops: ['All crops'],
    price: 300,
    currency: 'INR',
    rating: 4.5,
    reviews: 890
  }
];
