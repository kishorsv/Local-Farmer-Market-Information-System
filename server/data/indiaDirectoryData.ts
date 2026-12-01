/**
 * Official India Administrative & Agricultural Commodity Directory Seed
 * References:
 * - Local Government Directory (LGD), Ministry of Panchayati Raj: https://lgdirectory.gov.in/
 * - Integrated Government Online Directory (IGOD): https://igod.gov.in/sg/district/states
 * - e-NAM National Commodity Catalogue: https://enam.gov.in/commodity/commodity-list
 */

export interface IndiaStateSeed {
  lgdCode: string;
  name: string;
  type: 'State' | 'Union Territory';
  region: 'South' | 'West' | 'North' | 'East' | 'Central' | 'Northeast' | 'Islands';
  districts: string[];
}

export interface IndiaCategorySeed {
  slug: string;
  name: string;
  description: string;
  displayOrder: number;
}

export interface IndiaCommoditySeed {
  name: string;
  categorySlug: string;
  kannadaName: string;
  hindiName: string;
  aliases: string[];
  defaultUnit: string;
  varieties: string[];
  grades: string[];
  isPlantingSeed: boolean;
  marketClassification: 'wholesale_apmc' | 'direct_farm' | 'certified_input' | 'processed_agri';
  enamListed: boolean;
}

export const INDIA_STATES_AND_UTS: IndiaStateSeed[] = [
  // 28 STATES
  {
    lgdCode: '28',
    name: 'Andhra Pradesh',
    type: 'State',
    region: 'South',
    districts: [
      'Alluri Sitharama Raju', 'Anakapalli', 'Ananthapuramu', 'Annamayya', 'Bapatla',
      'Chittoor', 'Dr. B.R. Ambedkar Konaseema', 'East Godavari', 'Eluru', 'Guntur',
      'Kakinada', 'Krishna', 'Kurnool', 'Nandyal', 'NTR', 'Palnadu',
      'Parvathipuram Manyam', 'Prakasam', 'Sri Potti Sriramulu Nellore', 'Sri Sathya Sai',
      'Srikakulam', 'Tirupati', 'Visakhapatnam', 'Vizianagaram', 'West Godavari', 'Y.S.R. Kadapa',
    ],
  },
  {
    lgdCode: '12',
    name: 'Arunachal Pradesh',
    type: 'State',
    region: 'Northeast',
    districts: [
      'Anjaw', 'Bichom', 'Changlang', 'Dibang Valley', 'East Kameng', 'East Siang',
      'Kamle', 'Keyi Panyor', 'Kra Daadi', 'Kurung Kumey', 'Lepa Rada', 'Lohit',
      'Longding', 'Lower Dibang Valley', 'Lower Siang', 'Lower Subansiri', 'Namsai',
      'Pakke Kessang', 'Papum Pare', 'Shi Yomi', 'Siang', 'Tawang', 'Tirap',
      'Upper Siang', 'Upper Subansiri', 'West Kameng', 'West Siang',
    ],
  },
  {
    lgdCode: '18',
    name: 'Assam',
    type: 'State',
    region: 'Northeast',
    districts: [
      'Bajali', 'Baksa', 'Barpeta', 'Biswanath', 'Bongaigaon', 'Cachar', 'Charaideo',
      'Chirang', 'Darrang', 'Dhemaji', 'Dhubri', 'Dibrugarh', 'Dima Hasao', 'Goalpara',
      'Golaghat', 'Hailakandi', 'Hojai', 'Jorhat', 'Kamrup', 'Kamrup Metropolitan',
      'Karbi Anglong', 'Kokrajhar', 'Lakhimpur', 'Majuli', 'Morigaon', 'Nagaon',
      'Nalbari', 'Sivasagar', 'Sonitpur', 'South Salmara-Mankachar', 'Sribhumi',
      'Tamulpur', 'Tinsukia', 'Udalguri', 'West Karbi Anglong',
    ],
  },
  {
    lgdCode: '10',
    name: 'Bihar',
    type: 'State',
    region: 'East',
    districts: [
      'Araria', 'Arwal', 'Aurangabad', 'Banka', 'Begusarai', 'Bhagalpur', 'Bhojpur',
      'Buxar', 'Darbhanga', 'East Champaran', 'Gaya', 'Gopalganj', 'Jamui', 'Jehanabad',
      'Kaimur', 'Katihar', 'Khagaria', 'Kishanganj', 'Lakhisarai', 'Madhepura',
      'Madhubani', 'Munger', 'Muzaffarpur', 'Nalanda', 'Nawada', 'Patna', 'Purnia',
      'Rohtas', 'Saharsa', 'Samastipur', 'Saran', 'Sheikhpura', 'Sheohar', 'Sitamarhi',
      'Siwan', 'Supaul', 'Vaishali', 'West Champaran',
    ],
  },
  {
    lgdCode: '22',
    name: 'Chhattisgarh',
    type: 'State',
    region: 'Central',
    districts: [
      'Balod', 'Baloda Bazar-Bhatapara', 'Balrampur', 'Bastar', 'Bemetara', 'Bijapur',
      'Bilaspur', 'Dakshin Bastar Dantewada', 'Dhamtari', 'Durg', 'Gariaband',
      'Gaurela-Pendra-Marwahi', 'Janjgir-Champa', 'Jashpur', 'Kabirdham', 'Kanker',
      'Khairagarh-Chhuikhadan-Gandai', 'Kondagaon', 'Korba', 'Koriya', 'Mahasamund',
      'Manendragarh-Chirmiri-Bharatpur', 'Mohla-Manpur-Ambagarh Chowki', 'Mungeli',
      'Narayanpur', 'Raigarh', 'Raipur', 'Rajnandgaon', 'Sakti', 'Sarangarh-Bilaigarh',
      'Sukma', 'Surajpur', 'Surguja',
    ],
  },
  {
    lgdCode: '30',
    name: 'Goa',
    type: 'State',
    region: 'West',
    districts: ['North Goa', 'South Goa'],
  },
  {
    lgdCode: '24',
    name: 'Gujarat',
    type: 'State',
    region: 'West',
    districts: [
      'Ahmedabad', 'Amreli', 'Anand', 'Aravalli', 'Banaskantha', 'Bharuch', 'Bhavnagar',
      'Botad', 'Chhota Udaipur', 'Dahod', 'Dang', 'Devbhumi Dwarka', 'Gandhinagar',
      'Gir Somnath', 'Jamnagar', 'Junagadh', 'Kheda', 'Kutch', 'Mahisagar', 'Mehsana',
      'Morbi', 'Narmada', 'Navsari', 'Panchmahal', 'Patan', 'Porbandar', 'Rajkot',
      'Sabarkantha', 'Surat', 'Surendranagar', 'Tapi', 'Vadodara', 'Valsad',
    ],
  },
  {
    lgdCode: '06',
    name: 'Haryana',
    type: 'State',
    region: 'North',
    districts: [
      'Ambala', 'Bhiwani', 'Charkhi Dadri', 'Faridabad', 'Fatehabad', 'Gurugram',
      'Hisar', 'Jhajjar', 'Jind', 'Kaithal', 'Karnal', 'Kurukshetra', 'Mahendragarh',
      'Nuh', 'Palwal', 'Panchkula', 'Panipat', 'Rewari', 'Rohtak', 'Sirsa',
      'Sonipat', 'Yamunanagar',
    ],
  },
  {
    lgdCode: '02',
    name: 'Himachal Pradesh',
    type: 'State',
    region: 'North',
    districts: [
      'Bilaspur', 'Chamba', 'Hamirpur', 'Kangra', 'Kinnaur', 'Kullu',
      'Lahaul and Spiti', 'Mandi', 'Shimla', 'Sirmaur', 'Solan', 'Una',
    ],
  },
  {
    lgdCode: '20',
    name: 'Jharkhand',
    type: 'State',
    region: 'East',
    districts: [
      'Bokaro', 'Chatra', 'Deoghar', 'Dhanbad', 'Dumka', 'East Singhbhum', 'Garhwa',
      'Giridih', 'Godda', 'Gumla', 'Hazaribagh', 'Jamtara', 'Khunti', 'Koderma',
      'Latehar', 'Lohardaga', 'Pakur', 'Palamu', 'Ramgarh', 'Ranchi', 'Sahibganj',
      'Seraikela-Kharsawan', 'Simdega', 'West Singhbhum',
    ],
  },
  {
    lgdCode: '29',
    name: 'Karnataka',
    type: 'State',
    region: 'South',
    districts: [
      'Bagalkot', 'Ballari', 'Belagavi', 'Bengaluru Rural', 'Bengaluru Urban', 'Bidar',
      'Chamarajanagar', 'Chikkaballapur', 'Chikkamagaluru', 'Chitradurga',
      'Dakshina Kannada', 'Davanagere', 'Dharwad', 'Gadag', 'Hassan', 'Haveri',
      'Kalaburagi', 'Kodagu', 'Kolar', 'Koppal', 'Mandya', 'Mysuru', 'Raichur',
      'Ramanagara', 'Shivamogga', 'Tumakuru', 'Udupi', 'Uttara Kannada',
      'Vijayanagara', 'Vijayapura', 'Yadgir',
    ],
  },
  {
    lgdCode: '32',
    name: 'Kerala',
    type: 'State',
    region: 'South',
    districts: [
      'Alappuzha', 'Ernakulam', 'Idukki', 'Kannur', 'Kasaragod', 'Kollam', 'Kottayam',
      'Kozhikode', 'Malappuram', 'Palakkad', 'Pathanamthitta', 'Thiruvananthapuram',
      'Thrissur', 'Wayanad',
    ],
  },
  {
    lgdCode: '23',
    name: 'Madhya Pradesh',
    type: 'State',
    region: 'Central',
    districts: [
      'Agar Malwa', 'Alirajpur', 'Anuppur', 'Ashoknagar', 'Balaghat', 'Barwani', 'Betul',
      'Bhind', 'Bhopal', 'Burhanpur', 'Chhatarpur', 'Chhindwara', 'Damoh', 'Datia',
      'Dewas', 'Dhar', 'Dindori', 'Guna', 'Gwalior', 'Harda', 'Indore', 'Jabalpur',
      'Jhabua', 'Katni', 'Khandwa', 'Khargone', 'Maihar', 'Mandla', 'Mandsaur',
      'Mauganj', 'Morena', 'Narmadapuram', 'Narsinghpur', 'Neemuch', 'Niwari',
      'Pandhurna', 'Panna', 'Raisen', 'Rajgarh', 'Ratlam', 'Rewa', 'Sagar', 'Satna',
      'Sehore', 'Seoni', 'Shahdol', 'Shajapur', 'Sheopur', 'Shivpuri', 'Sidhi',
      'Singrauli', 'Tikamgarh', 'Ujjain', 'Umaria', 'Vidisha',
    ],
  },
  {
    lgdCode: '27',
    name: 'Maharashtra',
    type: 'State',
    region: 'West',
    districts: [
      'Ahilyanagar', 'Akola', 'Amravati', 'Beed', 'Bhandara', 'Buldhana', 'Chandrapur',
      'Chhatrapati Sambhajinagar', 'Dharashiv', 'Dhule', 'Gadchiroli', 'Gondia',
      'Hingoli', 'Jalgaon', 'Jalna', 'Kolhapur', 'Latur', 'Mumbai City',
      'Mumbai Suburban', 'Nagpur', 'Nanded', 'Nandurbar', 'Nashik', 'Palghar',
      'Parbhani', 'Pune', 'Raigad', 'Ratnagiri', 'Sangli', 'Satara', 'Sindhudurg',
      'Solapur', 'Thane', 'Wardha', 'Washim', 'Yavatmal',
    ],
  },
  {
    lgdCode: '14',
    name: 'Manipur',
    type: 'State',
    region: 'Northeast',
    districts: [
      'Bishnupur', 'Chandel', 'Churachandpur', 'Imphal East', 'Imphal West', 'Jiribam',
      'Kakching', 'Kamjong', 'Kangpokpi', 'Noney', 'Pherzawl', 'Senapati', 'Tamenglong',
      'Tengnoupal', 'Thoubal', 'Ukhrul',
    ],
  },
  {
    lgdCode: '17',
    name: 'Meghalaya',
    type: 'State',
    region: 'Northeast',
    districts: [
      'East Garo Hills', 'East Jaintia Hills', 'East Khasi Hills',
      'Eastern West Khasi Hills', 'North Garo Hills', 'Ri Bhoi', 'South Garo Hills',
      'South West Garo Hills', 'South West Khasi Hills', 'West Garo Hills',
      'West Jaintia Hills', 'West Khasi Hills',
    ],
  },
  {
    lgdCode: '15',
    name: 'Mizoram',
    type: 'State',
    region: 'Northeast',
    districts: [
      'Aizawl', 'Champhai', 'Hnahthial', 'Khawzawl', 'Kolasib', 'Lawngtlai',
      'Lunglei', 'Mamit', 'Saitual', 'Serchhip', 'Siaha',
    ],
  },
  {
    lgdCode: '13',
    name: 'Nagaland',
    type: 'State',
    region: 'Northeast',
    districts: [
      'Chumoukedima', 'Dimapur', 'Kiphire', 'Kohima', 'Longleng', 'Mokokchung', 'Mon',
      'Niuland', 'Noklak', 'Peren', 'Phek', 'Shamator', 'Tseminyu', 'Tuensang',
      'Wokha', 'Zunheboto',
    ],
  },
  {
    lgdCode: '21',
    name: 'Odisha',
    type: 'State',
    region: 'East',
    districts: [
      'Angul', 'Balangir', 'Balasore', 'Bargarh', 'Bhadrak', 'Boudh', 'Cuttack',
      'Deogarh', 'Dhenkanal', 'Gajapati', 'Ganjam', 'Jagatsinghpur', 'Jajpur',
      'Jharsuguda', 'Kalahandi', 'Kandhamal', 'Kendrapara', 'Kendujhar', 'Khordha',
      'Koraput', 'Malkangiri', 'Mayurbhanj', 'Nabarangpur', 'Nayagarh', 'Nuapada',
      'Puri', 'Rayagada', 'Sambalpur', 'Subarnapur', 'Sundargarh',
    ],
  },
  {
    lgdCode: '03',
    name: 'Punjab',
    type: 'State',
    region: 'North',
    districts: [
      'Amritsar', 'Barnala', 'Bathinda', 'Faridkot', 'Fatehgarh Sahib', 'Fazilka',
      'Ferozepur', 'Gurdaspur', 'Hoshiarpur', 'Jalandhar', 'Kapurthala', 'Ludhiana',
      'Malerkotla', 'Mansa', 'Moga', 'Pathankot', 'Patiala', 'Rupnagar',
      'Sahibzada Ajit Singh Nagar', 'Sangrur', 'Shahid Bhagat Singh Nagar',
      'Sri Muktsar Sahib', 'Tarn Taran',
    ],
  },
  {
    lgdCode: '08',
    name: 'Rajasthan',
    type: 'State',
    region: 'North',
    districts: [
      'Ajmer', 'Alwar', 'Balotra', 'Banswara', 'Baran', 'Barmer', 'Beawar', 'Bharatpur',
      'Bhilwara', 'Bikaner', 'Bundi', 'Chittorgarh', 'Churu', 'Dausa', 'Deeg', 'Dholpur',
      'Didwana-Kuchaman', 'Dungarpur', 'Hanumangarh', 'Jaipur', 'Jaisalmer', 'Jalore',
      'Jhalawar', 'Jhunjhunu', 'Jodhpur', 'Karauli', 'Khairthal-Tijara', 'Kota',
      'Kotputli-Behror', 'Nagaur', 'Pali', 'Phalodi', 'Pratapgarh', 'Rajsamand',
      'Salumbar', 'Sawai Madhopur', 'Sikar', 'Sirohi', 'Sri Ganganagar', 'Tonk', 'Udaipur',
    ],
  },
  {
    lgdCode: '11',
    name: 'Sikkim',
    type: 'State',
    region: 'Northeast',
    districts: ['Gangtok', 'Gyalshing', 'Mangan', 'Namchi', 'Pakyong', 'Soreng'],
  },
  {
    lgdCode: '33',
    name: 'Tamil Nadu',
    type: 'State',
    region: 'South',
    districts: [
      'Ariyalur', 'Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore', 'Dharmapuri',
      'Dindigul', 'Erode', 'Kallakurichi', 'Kancheepuram', 'Kanniyakumari', 'Karur',
      'Krishnagiri', 'Madurai', 'Mayiladuthurai', 'Nagapattinam', 'Namakkal',
      'Nilgiris', 'Perambalur', 'Pudukkottai', 'Ramanathapuram', 'Ranipet', 'Salem',
      'Sivaganga', 'Tenkasi', 'Thanjavur', 'Theni', 'Thoothukudi', 'Tiruchirappalli',
      'Tirunelveli', 'Tirupathur', 'Tiruppur', 'Tiruvallur', 'Tiruvannamalai',
      'Tiruvarur', 'Vellore', 'Viluppuram', 'Virudhunagar',
    ],
  },
  {
    lgdCode: '36',
    name: 'Telangana',
    type: 'State',
    region: 'South',
    districts: [
      'Adilabad', 'Bhadradri Kothagudem', 'Hanumakonda', 'Hyderabad', 'Jagtial',
      'Jangaon', 'Jayashankar Bhupalpally', 'Jogulamba Gadwal', 'Kamareddy',
      'Karimnagar', 'Khammam', 'Kumuram Bheem Asifabad', 'Mahabubabad', 'Mahabubnagar',
      'Mancherial', 'Medak', 'Medchal-Malkajgiri', 'Mulugu', 'Nagarkurnool', 'Nalgonda',
      'Narayanpet', 'Nirmal', 'Nizamabad', 'Peddapalli', 'Rajanna Sircilla',
      'Ranga Reddy', 'Sangareddy', 'Siddipet', 'Suryapet', 'Vikarabad', 'Wanaparthy',
      'Warangal', 'Yadadri Bhuvanagiri',
    ],
  },
  {
    lgdCode: '16',
    name: 'Tripura',
    type: 'State',
    region: 'Northeast',
    districts: [
      'Dhalai', 'Gomati', 'Khowai', 'North Tripura', 'Sepahijala', 'South Tripura',
      'Unakoti', 'West Tripura',
    ],
  },
  {
    lgdCode: '09',
    name: 'Uttar Pradesh',
    type: 'State',
    region: 'North',
    districts: [
      'Agra', 'Aligarh', 'Ambedkar Nagar', 'Amethi', 'Amroha', 'Auraiya', 'Ayodhya',
      'Azamgarh', 'Baghpat', 'Bahraich', 'Ballia', 'Balrampur', 'Banda', 'Barabanki',
      'Bareilly', 'Basti', 'Bhadohi', 'Bijnor', 'Budaun', 'Bulandshahr', 'Chandauli',
      'Chitrakoot', 'Deoria', 'Etah', 'Etawah', 'Farrukhabad', 'Fatehpur', 'Firozabad',
      'Gautam Buddha Nagar', 'Ghaziabad', 'Ghazipur', 'Gonda', 'Gorakhpur', 'Hamirpur',
      'Hapur', 'Hardoi', 'Hathras', 'Jalaun', 'Jaunpur', 'Jhansi', 'Kannauj',
      'Kanpur Dehat', 'Kanpur Nagar', 'Kasganj', 'Kaushambi', 'Kushinagar',
      'Lakhimpur Kheri', 'Lalitpur', 'Lucknow', 'Maharajganj', 'Mahoba', 'Mainpuri',
      'Mathura', 'Mau', 'Meerut', 'Mirzapur', 'Moradabad', 'Muzaffarnagar', 'Pilibhit',
      'Pratapgarh', 'Prayagraj', 'Raebareli', 'Rampur', 'Saharanpur', 'Sambhal',
      'Sant Kabir Nagar', 'Shahjahanpur', 'Shamli', 'Shravasti', 'Siddharthnagar',
      'Sitapur', 'Sonbhadra', 'Sultanpur', 'Unnao', 'Varanasi',
    ],
  },
  {
    lgdCode: '05',
    name: 'Uttarakhand',
    type: 'State',
    region: 'North',
    districts: [
      'Almora', 'Bageshwar', 'Chamoli', 'Champawat', 'Dehradun', 'Haridwar',
      'Nainital', 'Pauri Garhwal', 'Pithoragarh', 'Rudraprayag', 'Tehri Garhwal',
      'Udham Singh Nagar', 'Uttarkashi',
    ],
  },
  {
    lgdCode: '19',
    name: 'West Bengal',
    type: 'State',
    region: 'East',
    districts: [
      'Alipurduar', 'Bankura', 'Birbhum', 'Cooch Behar', 'Dakshin Dinajpur',
      'Darjeeling', 'Hooghly', 'Howrah', 'Jalpaiguri', 'Jhargram', 'Kalimpong',
      'Kolkata', 'Malda', 'Murshidabad', 'Nadia', 'North 24 Parganas',
      'Paschim Bardhaman', 'Paschim Medinipur', 'Purba Bardhaman', 'Purba Medinipur',
      'Purulia', 'South 24 Parganas', 'Uttar Dinajpur',
    ],
  },

  // 8 UNION TERRITORIES
  {
    lgdCode: '35',
    name: 'Andaman and Nicobar Islands',
    type: 'Union Territory',
    region: 'Islands',
    districts: ['Nicobar', 'North and Middle Andaman', 'South Andaman'],
  },
  {
    lgdCode: '04',
    name: 'Chandigarh',
    type: 'Union Territory',
    region: 'North',
    districts: ['Chandigarh'],
  },
  {
    lgdCode: '38',
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    type: 'Union Territory',
    region: 'West',
    districts: ['Dadra and Nagar Haveli', 'Daman', 'Diu'],
  },
  {
    lgdCode: '07',
    name: 'Delhi',
    type: 'Union Territory',
    region: 'North',
    districts: [
      'Central Delhi', 'East Delhi', 'New Delhi', 'North Delhi', 'North East Delhi',
      'North West Delhi', 'Shahdara', 'South Delhi', 'South East Delhi',
      'South West Delhi', 'West Delhi',
    ],
  },
  {
    lgdCode: '01',
    name: 'Jammu and Kashmir',
    type: 'Union Territory',
    region: 'North',
    districts: [
      'Anantnag', 'Bandipora', 'Baramulla', 'Budgam', 'Doda', 'Ganderbal', 'Jammu',
      'Kathua', 'Kishtwar', 'Kulgam', 'Kupwara', 'Poonch', 'Pulwama', 'Rajouri',
      'Ramban', 'Reasi', 'Samba', 'Shopian', 'Srinagar', 'Udhampur',
    ],
  },
  {
    lgdCode: '37',
    name: 'Ladakh',
    type: 'Union Territory',
    region: 'North',
    districts: ['Kargil', 'Leh'],
  },
  {
    lgdCode: '31',
    name: 'Lakshadweep',
    type: 'Union Territory',
    region: 'Islands',
    districts: ['Lakshadweep'],
  },
  {
    lgdCode: '34',
    name: 'Puducherry',
    type: 'Union Territory',
    region: 'South',
    districts: ['Karaikal', 'Mahe', 'Puducherry', 'Yanam'],
  },
];

// Selected major taluks/tehsils for Karnataka & key agricultural corridors (extensible by admins)
export const MAJOR_TALUKS_BY_DISTRICT: Record<string, string[]> = {
  Mysuru: ['Mysuru', 'Nanjangud', 'Hunsur', 'T. Narasipura', 'H.D. Kote', 'K.R. Nagar', 'Periyapatna', 'Saragur', 'Saligrama'],
  Mandya: ['Mandya', 'Maddur', 'Malavalli', 'Pandavapura', 'Srirangapatna', 'Nagamangala', 'K.R. Pet'],
  Hassan: ['Hassan', 'Arsikere', 'Belur', 'Channarayapatna', 'Holenarasipura', 'Sakleshpur', 'Alur', 'Arkalgud'],
  Chamarajanagar: ['Chamarajanagar', 'Gundlupet', 'Kollegal', 'Yelandur', 'Hanur'],
  'Bengaluru Urban': ['Bengaluru North', 'Bengaluru South', 'Bengaluru East', 'Anekal', 'Yelahanka'],
  'Bengaluru Rural': ['Devanahalli', 'Doddaballapura', 'Hosakote', 'Nelamangala'],
  Kolar: ['Kolar', 'Bangarapet', 'Malur', 'Mulbagal', 'Srinivaspur', 'K.G.F.'],
  Nashik: ['Nashik', 'Niphad', 'Lasalgaon', 'Sinnar', 'Malegaon', 'Dindori', 'Yeola'],
  Pune: ['Haveli', 'Baramati', 'Junnar', 'Khed', 'Shirur', 'Indapur', 'Daund'],
  Coimbatore: ['Coimbatore North', 'Coimbatore South', 'Pollachi', 'Mettupalayam', 'Sulur', 'Kinathukadavu'],
  Guntur: ['Guntur', 'Tenali', 'Mangalagiri', 'Ponnur', 'Tadikonda'],
  Indore: ['Indore', 'Mhow', 'Depalpur', 'Sanwer'],
  Ludhiana: ['Ludhiana East', 'Ludhiana West', 'Jagraon', 'Khanna', 'Samrala', 'Payal'],
};

export const ALL_INDIA_CATEGORIES: IndiaCategorySeed[] = [
  { slug: 'vegetables', name: 'Vegetables', description: 'Fresh field vegetables, gourds, roots, and leafy greens', displayOrder: 1 },
  { slug: 'fruits', name: 'Fruits', description: 'Orchard, tropical, citrus, and seasonal fresh fruits', displayOrder: 2 },
  { slug: 'food-grains', name: 'Food Grains', description: 'Paddy, rice, wheat, and staple food grains', displayOrder: 3 },
  { slug: 'cereals', name: 'Cereals & Millets', description: 'Ragi, jowar, bajra, maize, barley, and nutri-cereals', displayOrder: 4 },
  { slug: 'pulses', name: 'Pulses & Legumes', description: 'Tur/arhar, urad, moong, chana, masoor, and peas', displayOrder: 5 },
  { slug: 'oilseeds', name: 'Oilseeds', description: 'Groundnut, soybean, mustard, sunflower, sesame, and castor', displayOrder: 6 },
  { slug: 'seeds', name: 'Certified Sowing Seeds', description: 'Certified planting seeds, hybrid seed packets, and seedlings (distinct from food-grade)', displayOrder: 7 },
  { slug: 'spices', name: 'Spices & Condiments', description: 'Turmeric, dry chilli, pepper, cardamom, ginger, garlic, coriander, and cumin', displayOrder: 8 },
  { slug: 'plantation-crops', name: 'Plantation Crops', description: 'Coffee, tea, arecanut, rubber, cocoa, and cashew', displayOrder: 9 },
  { slug: 'commercial-crops', name: 'Commercial Crops', description: 'Cotton, sugarcane, jute, and industrial fiber crops', displayOrder: 10 },
  { slug: 'flowers', name: 'Flowers & Floriculture', description: 'Marigold, jasmine, rose, chrysanthemum, and tuberose', displayOrder: 11 },
  { slug: 'medicinal-plants', name: 'Medicinal & Aromatic Plants', description: 'Ashwagandha, tulsi, aloe vera, lemongrass, and mint', displayOrder: 12 },
  { slug: 'nursery-plants', name: 'Nursery Plants & Saplings', description: 'Grafted fruit saplings, vegetable seedlings, and ornamental nursery stock', displayOrder: 13 },
  { slug: 'fodder', name: 'Fodder & Animal Feed', description: 'Green fodder, dry hay, silage, maize stover, and oilcake', displayOrder: 14 },
  { slug: 'coconut-products', name: 'Coconut & Copra Products', description: 'Tender coconut, mature coconut, ball copra, milling copra, and coir', displayOrder: 15 },
  { slug: 'dry-fruits', name: 'Dry Fruits & Nuts', description: 'Almond, walnut, raisins, cashew kernels, and dates', displayOrder: 16 },
  { slug: 'honey-allied', name: 'Honey & Allied Farm Produce', description: 'Raw forest honey, beeswax, jaggery, and permitted apiary/allied produce', displayOrder: 17 },
  { slug: 'processed-agri', name: 'Processed Agricultural Products', description: 'Milled flours, cold-pressed oils, spice powders, pulses dal, and sun-dried produce', displayOrder: 18 },
  { slug: 'other-farm-produce', name: 'Other Permitted Farm Produce', description: 'Vermicompost, organic manure, neem cake, and farm inputs', displayOrder: 19 },
];

export const ALL_INDIA_COMMODITIES: IndiaCommoditySeed[] = [
  // 1. Vegetables
  { name: 'Tomato', categorySlug: 'vegetables', kannadaName: 'ಟೊಮೆಟೊ', hindiName: 'टमाटर', aliases: ['tamatar', 'nati tomato', 'hybrid tomato'], defaultUnit: 'quintal', varieties: ['Nati (Local)', 'Hybrid', 'Arka Rakshak', 'Heirloom'], grades: ['Grade A', 'Grade B', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Onion', categorySlug: 'vegetables', kannadaName: 'ಈರುಳ್ಳಿ', hindiName: 'प्याज', aliases: ['pyaz', 'kanda', 'eerulli', 'ullagadde'], defaultUnit: 'quintal', varieties: ['Nashik Red', 'Bellary Red', 'White Onion', 'Garwa'], grades: ['Grade A', 'Grade B', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Potato', categorySlug: 'vegetables', kannadaName: 'ಆಲೂಗಡ್ಡೆ', hindiName: 'आलू', aliases: ['aloo', 'batata', 'alugadde'], defaultUnit: 'quintal', varieties: ['Kufri Jyoti', 'Kufri Pukhraj', 'Chipsona', 'Local'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Carrot', categorySlug: 'vegetables', kannadaName: 'ಕ್ಯಾರೆಟ್', hindiName: 'गाजर', aliases: ['gajar', 'ooty carrot'], defaultUnit: 'quintal', varieties: ['Ooty Orange', 'Nantes', 'Kuroda'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'French Beans', categorySlug: 'vegetables', kannadaName: 'ಹುರುಳಿಕಾಯಿ', hindiName: 'फरास बीन', aliases: ['beans', 'hurulikayi', 'ring beans'], defaultUnit: 'quintal', varieties: ['Ring Beans', 'Bush Beans', 'Arka Komal'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Brinjal', categorySlug: 'vegetables', kannadaName: 'ಬದನೆಕಾಯಿ', hindiName: 'बैंगन', aliases: ['baingan', 'eggplant', 'badanekayi', 'mattigulla'], defaultUnit: 'quintal', varieties: ['Purple Round', 'Green Long', 'Mattigulla'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Cabbage', categorySlug: 'vegetables', kannadaName: 'ಎಲೆಕೋಸು', hindiName: 'पत्ता गोभी', aliases: ['patta gobhi', 'elekosu'], defaultUnit: 'quintal', varieties: ['Green Round', 'Red Cabbage'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Cauliflower', categorySlug: 'vegetables', kannadaName: 'ಹೂಕೋಸು', hindiName: 'फूल गोभी', aliases: ['phool gobhi', 'hukosu'], defaultUnit: 'quintal', varieties: ['Snowball', 'Pusa Katki'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Cucumber', categorySlug: 'vegetables', kannadaName: 'ಸೌತೆಕಾಯಿ', hindiName: 'खीरा', aliases: ['kheera', 'soutekayi'], defaultUnit: 'quintal', varieties: ['Green Long', 'English Seedless', 'Mangalore Southe'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Green Chilli', categorySlug: 'vegetables', kannadaName: 'ಹಸಿರು ಮೆಣಸಿನಕಾಯಿ', hindiName: 'हरी मिर्च', aliases: ['hari mirch', 'mirchi', 'hasiru menasinakayi'], defaultUnit: 'quintal', varieties: ['G4', 'Teja', 'Byadgi Green', 'Local Spicy'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Capsicum', categorySlug: 'vegetables', kannadaName: 'ದೊಣ್ಣ ಮೆಣಸಿನಕಾಯಿ', hindiName: 'शिमला मिर्च', aliases: ['shimla mirch', 'bell pepper'], defaultUnit: 'quintal', varieties: ['Green', 'Red', 'Yellow'], grades: ['Grade A', 'Polyhouse'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Okra (Bhindi)', categorySlug: 'vegetables', kannadaName: 'ಬೆಂಡೆಕಾಯಿ', hindiName: 'भिंडी', aliases: ['bhindi', 'ladies finger', 'bendekayi'], defaultUnit: 'quintal', varieties: ['Arka Anamika', 'Hybrid Green'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Bitter Gourd', categorySlug: 'vegetables', kannadaName: 'ಹಾಗಲಕಾಯಿ', hindiName: 'करेला', aliases: ['karela', 'hagalakayi'], defaultUnit: 'quintal', varieties: ['Dark Green', 'White Local'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Spinach & Leafy Greens', categorySlug: 'vegetables', kannadaName: 'ಪಾಲಕ್ ಸೊಪ್ಪು', hindiName: 'पालक', aliases: ['palak', 'soppu', 'methi', 'coriander leaves'], defaultUnit: 'kg', varieties: ['Palak', 'Methi', 'Amaranthus'], grades: ['Fresh Morning Cut'], isPlantingSeed: false, marketClassification: 'direct_farm', enamListed: true },

  // 2. Fruits
  { name: 'Mango', categorySlug: 'fruits', kannadaName: 'ಮಾವಿನಹಣ್ಣು', hindiName: 'आम', aliases: ['aam', 'mavinahannu', 'alphonso', 'badami', 'kesar', 'raspuri'], defaultUnit: 'quintal', varieties: ['Alphonso (Badami)', 'Raspuri', 'Kesar', 'Banganapalli', 'Dasheri', 'Mallika'], grades: ['Export Grade A', 'Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Banana', categorySlug: 'fruits', kannadaName: 'ಬಾಳೆಹಣ್ಣು', hindiName: 'केला', aliases: ['kela', 'balehannu', 'yelakki', 'nanjangud rasabale', 'robusta'], defaultUnit: 'quintal', varieties: ['Yelakki (Elakki)', 'Nanjangud Rasabale', 'Robusta', 'Grand Naine (G9)', 'Nendran'], grades: ['Grade A', 'Grade B'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Apple', categorySlug: 'fruits', kannadaName: 'ಸೇಬು', hindiName: 'सेब', aliases: ['seb', 'himachal apple', 'kashmir apple'], defaultUnit: 'quintal', varieties: ['Royal Delicious', 'Red Delicious', 'Kinnaur', 'Ambri'], grades: ['Extra Fancy', 'Grade A'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Grapes', categorySlug: 'fruits', kannadaName: 'ದ್ರಾಕ್ಷಿ', hindiName: 'अंगूर', aliases: ['angoor', 'drakshi', 'thompson seedless'], defaultUnit: 'quintal', varieties: ['Thompson Seedless', 'Sonaka', 'Bangalore Blue', 'Sharad Seedless'], grades: ['Export Grade', 'Grade A'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Orange', categorySlug: 'fruits', kannadaName: 'ಕಿತ್ತಳೆ', hindiName: 'संतरा', aliases: ['santra', 'nagpur orange', 'coorg mandarin'], defaultUnit: 'quintal', varieties: ['Nagpur Mandarin', 'Coorg Mandarin', 'Kinnow'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Papaya', categorySlug: 'fruits', kannadaName: 'ಪಪ್ಪಾಯಿ', hindiName: 'पपीता', aliases: ['papita', 'parangikayi'], defaultUnit: 'quintal', varieties: ['Red Lady', 'Taiwan 786', 'Coorg Honey Dew'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Pomegranate', categorySlug: 'fruits', kannadaName: 'ದಾಳಿಂಬೆ', hindiName: 'अनार', aliases: ['anar', 'dalimbe', 'bhagwa'], defaultUnit: 'quintal', varieties: ['Bhagwa', 'Ganesh', 'Super Bhagwa'], grades: ['Export Grade', 'Grade A'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Watermelon', categorySlug: 'fruits', kannadaName: 'ಕಲ್ಲಂಗಡಿ', hindiName: 'तरबूज', aliases: ['tarbooj', 'kallangadi'], defaultUnit: 'quintal', varieties: ['Sugar Baby', 'Kiran', 'Namdhari'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Pineapple', categorySlug: 'fruits', kannadaName: 'ಅನಾನಸ್', hindiName: 'अनानास', aliases: ['ananas', 'vazhakulam pineapple'], defaultUnit: 'quintal', varieties: ['Mauritius', 'Kew', 'Queen'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Guava', categorySlug: 'fruits', kannadaName: 'ಸೀಬೆಹಣ್ಣು', hindiName: 'अमरूद', aliases: ['amrood', 'seebehannu'], defaultUnit: 'quintal', varieties: ['Allahabad Safeda', 'Taiwan Pink', 'Lucknow 49'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Jackfruit', categorySlug: 'fruits', kannadaName: 'ಹಲಸಿನಹಣ್ಣು', hindiName: 'कटहल', aliases: ['kathal', 'halasinahannu'], defaultUnit: 'quintal', varieties: ['Siddu', 'Gumless', 'Chandra Halasu'], grades: ['Grade A', 'Raw Vegetable Grade'], isPlantingSeed: false, marketClassification: 'direct_farm', enamListed: true },

  // 3. Food Grains
  { name: 'Paddy', categorySlug: 'food-grains', kannadaName: 'ಭತ್ತ', hindiName: 'धान', aliases: ['dhan', 'bhatta', 'sona masoori paddy'], defaultUnit: 'quintal', varieties: ['Sona Masoori', 'IR-64', 'Basmati 1121', 'Jyothi', 'Rajamudi'], grades: ['Grade A', 'Common FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Rice', categorySlug: 'food-grains', kannadaName: 'ಅಕ್ಕಿ', hindiName: 'चावल', aliases: ['chawal', 'akki', 'basmati', 'sona masoori'], defaultUnit: 'quintal', varieties: ['Basmati 1121', 'Sona Masoori', 'Ponni', 'Red Matta', 'Rajamudi'], grades: ['Aged Premium', 'Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Wheat', categorySlug: 'food-grains', kannadaName: 'ಗೋಧಿ', hindiName: 'गेहूँ', aliases: ['gehu', 'godhi', 'sharbati wheat', 'lokwan'], defaultUnit: 'quintal', varieties: ['Sharbati', 'Lokwan', 'HD-2967', 'Khapli Emmer'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },

  // 4. Cereals & Millets
  { name: 'Ragi', categorySlug: 'cereals', kannadaName: 'ರಾಗಿ', hindiName: 'रागी', aliases: ['finger millet', 'nachni', 'mandua'], defaultUnit: 'quintal', varieties: ['GPU-28', 'Indaf-5', 'ML-365'], grades: ['Clean FAQ', 'Grade A'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Maize', categorySlug: 'cereals', kannadaName: 'ಮೆಕ್ಕೆಜೋಳ', hindiName: 'मक्का', aliases: ['makka', 'corn', 'mekkejola'], defaultUnit: 'quintal', varieties: ['Yellow Hybrid', 'Sweet Corn', 'White Maize'], grades: ['Grade A (14% Moisture)', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Jowar', categorySlug: 'cereals', kannadaName: 'ಜೋಳ', hindiName: 'ज्वार', aliases: ['sorghum', 'jola', 'maldandi'], defaultUnit: 'quintal', varieties: ['Maldandi', 'White Jowar', 'Yellow Jowar'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Bajra', categorySlug: 'cereals', kannadaName: 'ಸಜ್ಜೆ', hindiName: 'बाजरा', aliases: ['pearl millet', 'sajje'], defaultUnit: 'quintal', varieties: ['Desi Bajra', 'Hybrid'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Barley', categorySlug: 'cereals', kannadaName: 'ಬಾರ್ಲಿ', hindiName: 'जौ', aliases: ['jau'], defaultUnit: 'quintal', varieties: ['Malting Grade', 'Feed Grade'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Foxtail & Little Millets', categorySlug: 'cereals', kannadaName: 'ನವಣೆ / ಸಾಮೆ', hindiName: 'कंगनी / कुटकी', aliases: ['navane', 'same', 'siridhanya', 'kodo millet'], defaultUnit: 'quintal', varieties: ['Foxtail (Navane)', 'Little (Same)', 'Barnyard', 'Kodo'], grades: ['Dehusked Grade A', 'Unpolished'], isPlantingSeed: false, marketClassification: 'direct_farm', enamListed: true },

  // 5. Pulses & Legumes
  { name: 'Toor (Arhar / Pigeon Pea)', categorySlug: 'pulses', kannadaName: 'ತೊಗರಿ', hindiName: 'अरहर / तूर', aliases: ['toor', 'tur', 'arhar', 'togari', 'kalaburagi tur'], defaultUnit: 'quintal', varieties: ['Kalaburagi Red', 'Maruti', 'White Toor'], grades: ['FAQ', 'Bold Grade A'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Urad (Black Gram)', categorySlug: 'pulses', kannadaName: 'ಉದ್ದು', hindiName: 'उड़द', aliases: ['urad', 'uddu', 'black gram'], defaultUnit: 'quintal', varieties: ['Whole Black', 'Split Bold'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Moong (Green Gram)', categorySlug: 'pulses', kannadaName: 'ಹೆಸರುಕಾಳು', hindiName: 'मूँग', aliases: ['moong', 'hesarukalu', 'green gram'], defaultUnit: 'quintal', varieties: ['Shiny Green', 'Desi Moong'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Chickpeas (Chana)', categorySlug: 'pulses', kannadaName: 'ಕಡಲೆಕಾಳು', hindiName: 'चना', aliases: ['chana', 'bengal gram', 'kadalekalu', 'kabuli chana'], defaultUnit: 'quintal', varieties: ['Desi Chana', 'Kabuli Bold', 'Annigeri-1'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Masoor (Red Lentil)', categorySlug: 'pulses', kannadaName: 'ಮಸೂರ್ ಬೇಳೆ', hindiName: 'मसूर', aliases: ['masoor', 'lentil'], defaultUnit: 'quintal', varieties: ['Small Desi', 'Bold Masoor'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Green Peas', categorySlug: 'pulses', kannadaName: 'ಹಸಿರು ಬಟಾಣಿ', hindiName: 'मटर', aliases: ['matar', 'batani'], defaultUnit: 'quintal', varieties: ['Fresh Pod', 'Dry White Matar'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },

  // 6. Oilseeds
  { name: 'Groundnut', categorySlug: 'oilseeds', kannadaName: 'ಶೇಂಗಾ', hindiName: 'मूँगफली', aliases: ['peanut', 'shenga', 'mungfali', 'kadlekayi'], defaultUnit: 'quintal', varieties: ['G-20', 'TMV-2', 'Java Bold', 'K-6'], grades: ['Pod FAQ', 'Kernel HPS'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Sunflower Seed', categorySlug: 'oilseeds', kannadaName: 'ಸೂರ್ಯಕಾಂತಿ', hindiName: 'सूरजमुखी', aliases: ['suryakanti', 'surajmukhi'], defaultUnit: 'quintal', varieties: ['KBSH-44', 'Oil Grade'], grades: ['FAQ (40%+ Oil)', 'Grade A'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Sesame (Til)', categorySlug: 'oilseeds', kannadaName: 'ಎಳ್ಳು', hindiName: 'तिल', aliases: ['til', 'ellu', 'gingelly'], defaultUnit: 'quintal', varieties: ['White Bold', 'Black Sesame', 'Brown'], grades: ['99/1 Sortex', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Mustard Seed', categorySlug: 'oilseeds', kannadaName: 'ಸಾಸಿವೆ', hindiName: 'सरसों', aliases: ['sarson', 'rai', 'sasive'], defaultUnit: 'quintal', varieties: ['Black Bold', 'Yellow Mustard'], grades: ['42% Oil Condition', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Soybean', categorySlug: 'oilseeds', kannadaName: 'ಸೋಯಾಬೀನ್', hindiName: 'सोयाबीन', aliases: ['soya', 'js-335'], defaultUnit: 'quintal', varieties: ['JS-335', 'JS-9560', 'Yellow FAQ'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },

  // 7. Certified Sowing Seeds (Explicitly separated from food-grade commodities)
  { name: 'Certified Groundnut Sowing Seeds', categorySlug: 'seeds', kannadaName: 'ಪ್ರಮಾಣೀಕೃತ ಶೇಂಗಾ ಬಿತ್ತನೆ ಬೀಜ', hindiName: 'प्रमाणित मूँगफली बुवाई बीज', aliases: ['groundnut seed', 'sowing seed', 'bittane beeja'], defaultUnit: 'kg', varieties: ['TMV-2 Certified', 'GPBD-4', 'Kadiri-6'], grades: ['Foundation Seed', 'Certified Seed (Blue Tag)'], isPlantingSeed: true, marketClassification: 'certified_input', enamListed: false },
  { name: 'Certified Paddy Sowing Seeds', categorySlug: 'seeds', kannadaName: 'ಭತ್ತದ ಬಿತ್ತನೆ ಬೀಜ', hindiName: 'प्रमाणित धान बीज', aliases: ['paddy seed', 'rice seed'], defaultUnit: 'kg', varieties: ['BPT-5204 Sona Masoori', 'IR-64', 'Pusa Basmati'], grades: ['Certified Seed (Blue Tag)', 'Truthfully Labelled'], isPlantingSeed: true, marketClassification: 'certified_input', enamListed: false },
  { name: 'Certified Ragi Sowing Seeds', categorySlug: 'seeds', kannadaName: 'ರಾಗಿ ಬಿತ್ತನೆ ಬೀಜ', hindiName: 'रागी बुवाई बीज', aliases: ['ragi seed', 'finger millet seed'], defaultUnit: 'kg', varieties: ['GPU-28', 'ML-365', 'KMR-301'], grades: ['Certified Seed (Blue Tag)'], isPlantingSeed: true, marketClassification: 'certified_input', enamListed: false },
  { name: 'Hybrid Vegetable Seedlings & Seeds', categorySlug: 'seeds', kannadaName: 'ತರಕಾರಿ ಬಿತ್ತನೆ ಬೀಜಗಳು', hindiName: 'सब्जी बुवाई बीज', aliases: ['tomato seed', 'chilli seed', 'onion seed', 'seedlings'], defaultUnit: 'packet', varieties: ['Arka Rakshak Tomato', 'N-53 Onion', 'Byadgi Chilli'], grades: ['Certified Seed', 'F1 Hybrid'], isPlantingSeed: true, marketClassification: 'certified_input', enamListed: false },

  // 8. Spices & Condiments
  { name: 'Turmeric', categorySlug: 'spices', kannadaName: 'ಅರಿಶಿನ', hindiName: 'हल्दी', aliases: ['haldi', 'arishina', 'erode turmeric', 'chamarajanagar turmeric'], defaultUnit: 'quintal', varieties: ['Salem Finger', 'Erode Finger', 'Sangli Rajapuri', 'Bulb'], grades: ['Single Polish', 'Double Polish', 'High Curcumin'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Dry Red Chilli', categorySlug: 'spices', kannadaName: 'ಒಣ ಮೆಣಸಿನಕಾಯಿ', hindiName: 'सूखी लाल मिर्च', aliases: ['lal mirch', 'byadgi chilli', 'guntur chilli', 'teja chilli'], defaultUnit: 'quintal', varieties: ['Byadgi Dabbi', 'Byadgi Kaddi', 'Guntur Sannam', 'Teja S17'], grades: ['Stemless Grade A', 'With Stem FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Black Pepper', categorySlug: 'spices', kannadaName: 'ಕಾಳುಮೆಣಸು', hindiName: 'काली मिर्च', aliases: ['kali mirch', 'kalumenasu', 'malabar pepper', 'coorg pepper'], defaultUnit: 'quintal', varieties: ['Malabar Garbled (MG1)', 'Tellicherry Bold (TGSEB)', 'Coorg Local'], grades: ['550 GL Bold', '500 GL FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Cardamom', categorySlug: 'spices', kannadaName: 'ಏಲಕ್ಕಿ', hindiName: 'इलायची', aliases: ['elaichi', 'elakki'], defaultUnit: 'kg', varieties: ['8mm Bold Green', '7-8mm Alleppey Green'], grades: ['Export Bold', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Ginger', categorySlug: 'spices', kannadaName: 'ಶುಂಠಿ', hindiName: 'अदरक', aliases: ['adrak', 'shunti'], defaultUnit: 'quintal', varieties: ['Fresh Washed', 'Himachal', 'Maran', 'Dry Ginger'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Garlic', categorySlug: 'spices', kannadaName: 'ಬೆಳ್ಳುಳ್ಳಿ', hindiName: 'लहसुन', aliases: ['lahsun', 'bellulli'], defaultUnit: 'quintal', varieties: ['Ooty Bold', 'MP Desi', 'G282'], grades: ['Bold Grade A', 'Medium FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Coriander Seed', categorySlug: 'spices', kannadaName: 'ಕೊತ್ತಂಬರಿ ಬೀಜ', hindiName: 'धनिया', aliases: ['dhaniya', 'kottambari'], defaultUnit: 'quintal', varieties: ['Eagle', 'Scooter', 'Badami'], grades: ['Sortex Clean', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Cumin (Jeera)', categorySlug: 'spices', kannadaName: 'ಜೀರಿಗೆ', hindiName: 'जीरा', aliases: ['jeera', 'jeerige'], defaultUnit: 'quintal', varieties: ['Unjha Bold', 'Singapore Quality', 'Europe Quality'], grades: ['99% Clean', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },

  // 9. Plantation Crops
  { name: 'Coffee Beans', categorySlug: 'plantation-crops', kannadaName: 'ಕಾಫಿ ಬೀಜ', hindiName: 'कॉफ़ी', aliases: ['arabica', 'robusta', 'chikmagalur coffee', 'coorg coffee'], defaultUnit: 'quintal', varieties: ['Arabica Parchment', 'Robusta Cherry', 'Plantation A'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Arecanut (Supari)', categorySlug: 'plantation-crops', kannadaName: 'ಅಡಿಕೆ', hindiName: 'सुपारी', aliases: ['adike', 'supari', 'betelnut'], defaultUnit: 'quintal', varieties: ['Rashi', 'Chali (White)', 'Saraku', 'Bette'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Tea Leaf', categorySlug: 'plantation-crops', kannadaName: 'ಚಹಾ ಎಲೆ', hindiName: 'चाय पत्ती', aliases: ['chai', 'assam tea', 'nilgiri tea'], defaultUnit: 'kg', varieties: ['Assam CTC', 'Darjeeling Orthodox', 'Nilgiri'], grades: ['BOPSM', 'Dust', 'Whole Leaf'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },

  // 10. Commercial Crops
  { name: 'Cotton (Kapas)', categorySlug: 'commercial-crops', kannadaName: 'ಹತ್ತಿ', hindiName: 'कपास', aliases: ['kapas', 'hatti', 'shankar-6'], defaultUnit: 'quintal', varieties: ['Shankar-6', 'DCH-32', 'Bunny Bt'], grades: ['Long Staple', 'Medium Staple FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Sugarcane', categorySlug: 'commercial-crops', kannadaName: 'ಕಬ್ಬು', hindiName: 'गन्ना', aliases: ['ganna', 'kabbu'], defaultUnit: 'tonne', varieties: ['CO-86032', 'CO-62175', 'Mandya Local'], grades: ['Mill Grade (High Brix)', 'Jaggery Grade'], isPlantingSeed: false, marketClassification: 'direct_farm', enamListed: true },

  // 11. Flowers
  { name: 'Marigold', categorySlug: 'flowers', kannadaName: 'ಚೆಂಡು ಹೂವು', hindiName: 'गेंदा', aliases: ['genda', 'chendu huvu'], defaultUnit: 'kg', varieties: ['Orange African', 'Yellow French'], grades: ['Fresh Grade A'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Mysuru Jasmine (Mallige)', categorySlug: 'flowers', kannadaName: 'ಮೈಸೂರು ಮಲ್ಲಿಗೆ', hindiName: 'चमेली', aliases: ['mallige', 'chameli', 'mogra'], defaultUnit: 'kg', varieties: ['Mysuru Mallige GI', 'Udupi Mallige', 'Kakada'], grades: ['Morning Fresh Buds'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Rose', categorySlug: 'flowers', kannadaName: 'ಗುಲಾಬಿ', hindiName: 'गुलाब', aliases: ['gulab', 'gulabi'], defaultUnit: 'kg', varieties: ['Dutch Red', 'Button Rose', 'Panner Rose'], grades: ['Export Stem', 'Loose Garland'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },

  // 12. Medicinal Plants
  { name: 'Ashwagandha', categorySlug: 'medicinal-plants', kannadaName: 'ಅಶ್ವಗಂಧ', hindiName: 'अश्वगंधा', aliases: ['withania', 'winter cherry'], defaultUnit: 'quintal', varieties: ['Jawahar-20', 'Poshita Dry Root'], grades: ['Grade A Root'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },
  { name: 'Tulsi & Lemongrass', categorySlug: 'medicinal-plants', kannadaName: 'ತುಳಸಿ / ನಿಂಬೆ ಹುಲ್ಲು', hindiName: 'तुलसी / लेमनग्रास', aliases: ['holy basil', 'medicinal herbs'], defaultUnit: 'kg', varieties: ['Rama Tulsi', 'Krishna Tulsi', 'Krishna Lemongrass'], grades: ['Shade-Dried Leaf'], isPlantingSeed: false, marketClassification: 'direct_farm', enamListed: false },

  // 13. Nursery Plants
  { name: 'Grafted Fruit Saplings', categorySlug: 'nursery-plants', kannadaName: 'ಕಸಿ ಹಣ್ಣಿನ ಸಸಿಗಳು', hindiName: 'कलमी फल पौधे', aliases: ['mango sapling', 'coconut seedling', 'nursery'], defaultUnit: 'piece', varieties: ['Alphonso Graft', 'Tiptur Tall Coconut', 'Tissue Culture G9 Banana'], grades: ['Certified Nursery Stock'], isPlantingSeed: true, marketClassification: 'certified_input', enamListed: false },

  // 14. Fodder
  { name: 'Green Fodder & Dry Hay', categorySlug: 'fodder', kannadaName: 'ಮೇವು / ಒಣ ಹುಲ್ಲು', hindiName: 'चारा / सूखा भूसा', aliases: ['chara', 'bhusa', 'silage', 'paddy straw', 'napier grass'], defaultUnit: 'tonne', varieties: ['Super Napier', 'Maize Silage', 'Paddy Straw Bales', 'Ragi Straw'], grades: ['Dry Baled', 'Fresh Silage'], isPlantingSeed: false, marketClassification: 'direct_farm', enamListed: false },

  // 15. Coconut Products
  { name: 'Coconut & Copra', categorySlug: 'coconut-products', kannadaName: 'ತೆಂಗಿನಕಾಯಿ / ಕೊಬ್ಬರಿ', hindiName: 'नारियल / खोपरा', aliases: ['nariyal', 'tenginakayi', 'kobbari', 'tiptur copra', 'tender coconut'], defaultUnit: 'quintal', varieties: ['Tiptur Ball Copra', 'Milling Copra', 'Maddur Tender Coconut', 'Mature Husked'], grades: ['Grade A', 'FAQ'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },

  // 16. Dry Fruits
  { name: 'Cashew & Raisins', categorySlug: 'dry-fruits', kannadaName: 'ಗೋಡಂಬಿ / ಒಣ ದ್ರಾಕ್ಷಿ', hindiName: 'काजू / किशमिश', aliases: ['kaju', 'kishmish', 'godambi', 'almonds'], defaultUnit: 'kg', varieties: ['W240 Cashew', 'W320 Cashew', 'Sangli Green Raisins', 'Raw Cashew Nut'], grades: ['Export Grade', 'Grade A'], isPlantingSeed: false, marketClassification: 'wholesale_apmc', enamListed: true },

  // 17. Honey & Allied Farm Produce
  { name: 'Raw Forest Honey & Organic Jaggery', categorySlug: 'honey-allied', kannadaName: 'ಜೇನುತುಪ್ಪ / ಸಾವಯವ ಬೆಲ್ಲ', hindiName: 'शहद / जैविक गुड़', aliases: ['shahad', 'jenutuppa', 'gur', 'bella', 'mandya jaggery'], defaultUnit: 'kg', varieties: ['Coorg Multiflora Honey', 'Mandya Bucket Jaggery', 'Organic Powdered Jaggery'], grades: ['Unprocessed Pure', 'FSSAI Grade A'], isPlantingSeed: false, marketClassification: 'direct_farm', enamListed: true },

  // 18. Processed Agricultural Products
  { name: 'Cold-Pressed Oils & Milled Flours', categorySlug: 'processed-agri', kannadaName: 'ಗಾಣದ ಎಣ್ಣೆ / ಹಿಟ್ಟು', hindiName: 'कच्ची घानी तेल / आटा', aliases: ['groundnut oil', 'ragi flour', 'turmeric powder', 'dal'], defaultUnit: 'kg', varieties: ['Wood-Pressed Groundnut Oil', 'Sprouted Ragi Malt', 'Stone-Ground Wheat Atta'], grades: ['Farm-Processed Grade A'], isPlantingSeed: false, marketClassification: 'processed_agri', enamListed: false },

  // 19. Other Permitted Farm Produce
  { name: 'Vermicompost & Organic Manure', categorySlug: 'other-farm-produce', kannadaName: 'ಎರೆಹುಳು ಗೊಬ್ಬರ', hindiName: 'वर्मीकम्पोस्ट / जैविक खाद', aliases: ['compost', 'gobar khad', 'neem cake', 'manure'], defaultUnit: 'bag', varieties: ['Enriched Vermicompost (50kg)', 'Neem Oil Cake', 'Panchagavya'], grades: ['Moisture Tested Organic'], isPlantingSeed: false, marketClassification: 'certified_input', enamListed: false },
];
