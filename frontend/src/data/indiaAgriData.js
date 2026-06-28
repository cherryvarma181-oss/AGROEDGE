// Comprehensive Indian Agriculture Data (Mock)
export const cropsData = [
  // Cereals
  { id: 'paddy', name: 'Paddy', category: 'Cereals', scientificName: 'Oryza sativa', priceToday: 2200, unit: 'Quintal' },
  { id: 'wheat', name: 'Wheat', category: 'Cereals', scientificName: 'Triticum aestivum', priceToday: 2400, unit: 'Quintal' },
  { id: 'maize', name: 'Maize', category: 'Cereals', scientificName: 'Zea mays', priceToday: 2100, unit: 'Quintal' },
  { id: 'bajra', name: 'Pearl Millet (Bajra)', category: 'Cereals', scientificName: 'Pennisetum glaucum', priceToday: 2350, unit: 'Quintal' },
  { id: 'jowar', name: 'Sorghum (Jowar)', category: 'Cereals', scientificName: 'Sorghum bicolor', priceToday: 2800, unit: 'Quintal' },
  { id: 'ragi', name: 'Finger Millet (Ragi)', category: 'Cereals', scientificName: 'Eleusine coracana', priceToday: 3200, unit: 'Quintal' },
  { id: 'barley', name: 'Barley', category: 'Cereals', scientificName: 'Hordeum vulgare', priceToday: 2100, unit: 'Quintal' },

  // Pulses
  { id: 'chana', name: 'Bengal Gram (Chana)', category: 'Pulses', scientificName: 'Cicer arietinum', priceToday: 5500, unit: 'Quintal' },
  { id: 'tur', name: 'Red Gram (Tur/Arhar)', category: 'Pulses', scientificName: 'Cajanus cajan', priceToday: 9500, unit: 'Quintal' },
  { id: 'moong', name: 'Green Gram (Moong)', category: 'Pulses', scientificName: 'Vigna radiata', priceToday: 8200, unit: 'Quintal' },
  { id: 'urad', name: 'Black Gram (Urad)', category: 'Pulses', scientificName: 'Vigna mungo', priceToday: 8500, unit: 'Quintal' },
  { id: 'masoor', name: 'Lentils (Masoor)', category: 'Pulses', scientificName: 'Lens culinaris', priceToday: 6200, unit: 'Quintal' },

  // Oilseeds
  { id: 'groundnut', name: 'Groundnut', category: 'Oilseeds', scientificName: 'Arachis hypogaea', priceToday: 6000, unit: 'Quintal' },
  { id: 'mustard', name: 'Mustard', category: 'Oilseeds', scientificName: 'Brassica juncea', priceToday: 5400, unit: 'Quintal' },
  { id: 'soybean', name: 'Soybean', category: 'Oilseeds', scientificName: 'Glycine max', priceToday: 4800, unit: 'Quintal' },
  { id: 'sunflower', name: 'Sunflower', category: 'Oilseeds', scientificName: 'Helianthus annuus', priceToday: 6200, unit: 'Quintal' },
  { id: 'sesame', name: 'Sesame', category: 'Oilseeds', scientificName: 'Sesamum indicum', priceToday: 13000, unit: 'Quintal' },
  { id: 'castor', name: 'Castor', category: 'Oilseeds', scientificName: 'Ricinus communis', priceToday: 6800, unit: 'Quintal' },

  // Commercial
  { id: 'cotton', name: 'Cotton', category: 'Commercial', scientificName: 'Gossypium', priceToday: 7200, unit: 'Quintal' },
  { id: 'sugarcane', name: 'Sugarcane', category: 'Commercial', scientificName: 'Saccharum officinarum', priceToday: 315, unit: 'Quintal' },
  { id: 'jute', name: 'Jute', category: 'Commercial', scientificName: 'Corchorus', priceToday: 4500, unit: 'Quintal' },
  { id: 'tobacco', name: 'Tobacco', category: 'Commercial', scientificName: 'Nicotiana tabacum', priceToday: 18000, unit: 'Quintal' },

  // Fruits
  { id: 'mango', name: 'Mango', category: 'Fruits', scientificName: 'Mangifera indica', priceToday: 4000, unit: 'Quintal' },
  { id: 'banana', name: 'Banana', category: 'Fruits', scientificName: 'Musa', priceToday: 1500, unit: 'Quintal' },
  { id: 'apple', name: 'Apple', category: 'Fruits', scientificName: 'Malus domestica', priceToday: 6500, unit: 'Quintal' },
  { id: 'orange', name: 'Orange', category: 'Fruits', scientificName: 'Citrus × sinensis', priceToday: 3500, unit: 'Quintal' },
  { id: 'papaya', name: 'Papaya', category: 'Fruits', scientificName: 'Carica papaya', priceToday: 1800, unit: 'Quintal' },
  { id: 'guava', name: 'Guava', category: 'Fruits', scientificName: 'Psidium guajava', priceToday: 2500, unit: 'Quintal' },
  { id: 'grapes', name: 'Grapes', category: 'Fruits', scientificName: 'Vitis vinifera', priceToday: 5500, unit: 'Quintal' },
  { id: 'pomegranate', name: 'Pomegranate', category: 'Fruits', scientificName: 'Punica granatum', priceToday: 8000, unit: 'Quintal' },

  // Vegetables
  { id: 'tomato', name: 'Tomato', category: 'Vegetables', scientificName: 'Solanum lycopersicum', priceToday: 1200, unit: 'Quintal' },
  { id: 'onion', name: 'Onion', category: 'Vegetables', scientificName: 'Allium cepa', priceToday: 2100, unit: 'Quintal' },
  { id: 'potato', name: 'Potato', category: 'Vegetables', scientificName: 'Solanum tuberosum', priceToday: 1500, unit: 'Quintal' },
  { id: 'brinjal', name: 'Brinjal', category: 'Vegetables', scientificName: 'Solanum melongena', priceToday: 1800, unit: 'Quintal' },
  { id: 'chilli', name: 'Green Chilli', category: 'Vegetables', scientificName: 'Capsicum annuum', priceToday: 3500, unit: 'Quintal' },
  { id: 'cabbage', name: 'Cabbage', category: 'Vegetables', scientificName: 'Brassica oleracea var. capitata', priceToday: 1100, unit: 'Quintal' },
  { id: 'cauliflower', name: 'Cauliflower', category: 'Vegetables', scientificName: 'Brassica oleracea var. botrytis', priceToday: 1400, unit: 'Quintal' },
  { id: 'okra', name: 'Okra (Bhindi)', category: 'Vegetables', scientificName: 'Abelmoschus esculentus', priceToday: 2500, unit: 'Quintal' },

  // Spices
  { id: 'turmeric', name: 'Turmeric', category: 'Spices', scientificName: 'Curcuma longa', priceToday: 13500, unit: 'Quintal' },
  { id: 'coriander', name: 'Coriander', category: 'Spices', scientificName: 'Coriandrum sativum', priceToday: 7800, unit: 'Quintal' },
  { id: 'cumin', name: 'Cumin (Jeera)', category: 'Spices', scientificName: 'Cuminum cyminum', priceToday: 26000, unit: 'Quintal' },
  { id: 'cardamom', name: 'Cardamom', category: 'Spices', scientificName: 'Elettaria cardamomum', priceToday: 185000, unit: 'Quintal' },
  { id: 'black-pepper', name: 'Black Pepper', category: 'Spices', scientificName: 'Piper nigrum', priceToday: 55000, unit: 'Quintal' },
  { id: 'ginger', name: 'Ginger', category: 'Spices', scientificName: 'Zingiber officinale', priceToday: 8500, unit: 'Quintal' },
  { id: 'garlic', name: 'Garlic', category: 'Spices', scientificName: 'Allium sativum', priceToday: 14000, unit: 'Quintal' },

  // Plantation
  { id: 'tea', name: 'Tea', category: 'Plantation', scientificName: 'Camellia sinensis', priceToday: 18000, unit: 'Quintal' },
  { id: 'coffee', name: 'Coffee', category: 'Plantation', scientificName: 'Coffea', priceToday: 22000, unit: 'Quintal' },
  { id: 'coconut', name: 'Coconut', category: 'Plantation', scientificName: 'Cocos nucifera', priceToday: 3000, unit: 'Quintal' },
  { id: 'rubber', name: 'Rubber', category: 'Plantation', scientificName: 'Hevea brasiliensis', priceToday: 15500, unit: 'Quintal' },
  { id: 'arecanut', name: 'Arecanut', category: 'Plantation', scientificName: 'Areca catechu', priceToday: 38000, unit: 'Quintal' },
  { id: 'cashew', name: 'Cashew', category: 'Plantation', scientificName: 'Anacardium occidentale', priceToday: 70000, unit: 'Quintal' },

  // Medicinal & Aromatic
  { id: 'ashwagandha', name: 'Ashwagandha', category: 'Medicinal', scientificName: 'Withania somnifera', priceToday: 24000, unit: 'Quintal' },
  { id: 'aloe-vera', name: 'Aloe Vera', category: 'Medicinal', scientificName: 'Aloe barbadensis', priceToday: 3500, unit: 'Quintal' },
  { id: 'mint', name: 'Mint', category: 'Aromatic', scientificName: 'Mentha', priceToday: 6000, unit: 'Quintal' },
  { id: 'lemongrass', name: 'Lemongrass', category: 'Aromatic', scientificName: 'Cymbopogon', priceToday: 5500, unit: 'Quintal' },

  // Floriculture
  { id: 'rose', name: 'Rose', category: 'Floriculture', scientificName: 'Rosa', priceToday: 12000, unit: 'Quintal' },
  { id: 'marigold', name: 'Marigold', category: 'Floriculture', scientificName: 'Tagetes', priceToday: 4000, unit: 'Quintal' },
  { id: 'jasmine', name: 'Jasmine', category: 'Floriculture', scientificName: 'Jasminum', priceToday: 25000, unit: 'Quintal' },
];

export const statesData = [
  { id: 'andaman-and-nicobar', name: 'Andaman and Nicobar', districts: ['nicobars', 'north-and-middle-andaman', 'south-andaman'] },
  { id: 'andhra-pradesh', name: 'Andhra Pradesh', districts: ['vizianagaram', 'srikakulam', 'guntur', 'krishna', 'chittoor', 'east-godavari', 'west-godavari', 'anantapur', 'kurnool', 'prakasam'] },
  { id: 'arunachal-pradesh', name: 'Arunachal Pradesh', districts: ['tawang', 'west-kameng', 'east-kameng', 'papum-pare', 'lower-subansiri'] },
  { id: 'assam', name: 'Assam', districts: ['baksa', 'barpeta', 'cachar', 'darrang', 'dhemaji', 'dhubri', 'dibrugarh', 'goalpara', 'golaghat', 'kamrup'] },
  { id: 'bihar', name: 'Bihar', districts: ['patna', 'gaya', 'muzaffarpur', 'bhagalpur', 'darbhanga', 'purnia', 'rohtas', 'begusarai', 'samastipur'] },
  { id: 'chandigarh', name: 'Chandigarh', districts: ['chandigarh'] },
  { id: 'chhattisgarh', name: 'Chhattisgarh', districts: ['raipur', 'bilaspur', 'durg', 'korba', 'raigarh', 'bastar', 'surguja'] },
  { id: 'dadra-and-nagar-haveli', name: 'Dadra and Nagar Haveli', districts: ['dadra-and-nagar-haveli'] },
  { id: 'daman-and-diu', name: 'Daman and Diu', districts: ['daman', 'diu'] },
  { id: 'delhi', name: 'Delhi', districts: ['central-delhi', 'east-delhi', 'new-delhi', 'north-delhi', 'south-delhi', 'west-delhi'] },
  { id: 'goa', name: 'Goa', districts: ['north-goa', 'south-goa'] },
  { id: 'gujarat', name: 'Gujarat', districts: ['ahmedabad', 'surat', 'vadodara', 'rajkot', 'bhavnagar', 'jamnagar', 'junagadh', 'gandhinagar', 'kutch', 'mehsana'] },
  { id: 'haryana', name: 'Haryana', districts: ['faridabad', 'gurugram', 'panipat', 'ambala', 'yamunanagar', 'rohtak', 'hisar', 'karnal', 'sonipat', 'panchkula'] },
  { id: 'himachal-pradesh', name: 'Himachal Pradesh', districts: ['kangra', 'shimla', 'mandi', 'kullu', 'solan', 'sirmaur', 'chamba', 'bilaspur', 'una'] },
  { id: 'jammu-and-kashmir', name: 'Jammu and Kashmir', districts: ['srinagar', 'jammu', 'anantnag', 'baramulla', 'kupwara', 'pulwama', 'budgam', 'kathua'] },
  { id: 'jharkhand', name: 'Jharkhand', districts: ['ranchi', 'dhanbad', 'bokaro', 'purbi-singhbhum', 'hazaribagh', 'giridih', 'ramgarh', 'palamu', 'deoghar'] },
  { id: 'karnataka', name: 'Karnataka', districts: ['bengaluru-urban', 'belagavi', 'mysuru', 'tumakuru', 'kalaburagi', 'ballari', 'vijayapura', 'dakshina-kannada', 'dharwad'] },
  { id: 'kerala', name: 'Kerala', districts: ['thiruvananthapuram', 'ernakulam', 'kozhikode', 'malappuram', 'thrissur', 'palakkad', 'kollam', 'kannur', 'alappuzha'] },
  { id: 'ladakh', name: 'Ladakh', districts: ['kargil', 'leh'] },
  { id: 'lakshadweep', name: 'Lakshadweep', districts: ['lakshadweep'] },
  { id: 'madhya-pradesh', name: 'Madhya Pradesh', districts: ['indore', 'bhopal', 'jabalpur', 'gwalior', 'ujjain', 'sagar', 'rewa', 'satna', 'ratlam', 'chhindwara'] },
  { id: 'maharashtra', name: 'Maharashtra', districts: ['mumbai', 'pune', 'nagpur', 'thane', 'nashik', 'aurangabad', 'solapur', 'kolhapur', 'jalgaon', 'amravati'] },
  { id: 'manipur', name: 'Manipur', districts: ['imphal-east', 'imphal-west', 'thoubal', 'churachandpur'] },
  { id: 'meghalaya', name: 'Meghalaya', districts: ['east-khasi-hills', 'west-garo-hills', 'jaintia-hills'] },
  { id: 'mizoram', name: 'Mizoram', districts: ['aizawl', 'lunglei', 'saiha'] },
  { id: 'nagaland', name: 'Nagaland', districts: ['dimapur', 'kohima', 'mokokchung'] },
  { id: 'odisha', name: 'Odisha', districts: ['khordha', 'cuttack', 'ganjam', 'sundargarh', 'mayurbhanj', 'puri', 'balasore', 'bhadrak', 'sambalpur', 'angul'] },
  { id: 'puducherry', name: 'Puducherry', districts: ['puducherry', 'karaikal', 'mahe', 'yanam'] },
  { id: 'punjab', name: 'Punjab', districts: ['ludhiana', 'amritsar', 'jalandhar', 'patiala', 'bathinda', 'mohali', 'hosiarpur', 'pathankot'] },
  { id: 'rajasthan', name: 'Rajasthan', districts: ['jaipur', 'jodhpur', 'kota', 'bikaner', 'ajmer', 'udaipur', 'bhilwara', 'alwar', 'sikar', 'pali'] },
  { id: 'sikkim', name: 'Sikkim', districts: ['east-sikkim', 'west-sikkim', 'north-sikkim', 'south-sikkim'] },
  { id: 'tamil-nadu', name: 'Tamil Nadu', districts: ['chennai', 'coimbatore', 'madurai', 'tiruchirappalli', 'salem', 'tirunelveli', 'vellore', 'erode', 'tuticorin', 'thanjavur'] },
  { id: 'telangana', name: 'Telangana', districts: ['hyderabad', 'warangal', 'nizamabad', 'karimnagar', 'khammam', 'ranga-reddy', 'medak', 'nalgonda', 'mahbubnagar'] },
  { id: 'tripura', name: 'Tripura', districts: ['west-tripura', 'gomati', 'south-tripura', 'dhalai'] },
  { id: 'uttar-pradesh', name: 'Uttar Pradesh', districts: ['lucknow', 'kanpur', 'ghaziabad', 'agra', 'meerut', 'varanasi', 'allahabad', 'bareilly', 'aligarh', 'moradabad'] },
  { id: 'uttarakhand', name: 'Uttarakhand', districts: ['dehradun', 'haridwar', 'udham-singh-nagar', 'nainital', 'pauri-garhwal', 'almora', 'tehri-garhwal'] },
  { id: 'west-bengal', name: 'West Bengal', districts: ['kolkata', 'north-24-parganas', 'south-24-parganas', 'howrah', 'hooghly', 'darjeeling', 'paschim-medinipur', 'murshidabad', 'nadia', 'purba-bardhaman'] }
];
