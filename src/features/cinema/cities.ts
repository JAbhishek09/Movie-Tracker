type City = { value: string; label: string; bms?: string };

// `value` is District's own name for the city page. All were checked in December 2026.
// `bms` is BookMyShow's, only for the biggest cities. The rest open its front page, which asks for the city.
export const cities: City[] = [
  { value: 'agra', label: 'Agra' }, { value: 'ahmedabad', label: 'Ahmedabad', bms: 'ahmedabad' }, { value: 'amritsar', label: 'Amritsar' },
  { value: 'anantapur', label: 'Anantapur' }, { value: 'aurangabad', label: 'Aurangabad' }, { value: 'bengaluru', label: 'Bengaluru', bms: 'bengaluru' },
  { value: 'bhopal', label: 'Bhopal' }, { value: 'bhubaneswar', label: 'Bhubaneswar' }, { value: 'chandigarh', label: 'Chandigarh', bms: 'chandigarh' },
  { value: 'chennai', label: 'Chennai', bms: 'chennai' }, { value: 'coimbatore', label: 'Coimbatore' }, { value: 'dehradun', label: 'Dehradun' },
  { value: 'delhi-ncr', label: 'Delhi NCR', bms: 'national-capital-region-ncr' }, { value: 'goa', label: 'Goa' }, { value: 'guntur', label: 'Guntur' },
  { value: 'guwahati', label: 'Guwahati' }, { value: 'hyderabad', label: 'Hyderabad', bms: 'hyderabad' }, { value: 'indore', label: 'Indore' },
  { value: 'jaipur', label: 'Jaipur' }, { value: 'jodhpur', label: 'Jodhpur' }, { value: 'kakinada', label: 'Kakinada' }, { value: 'kanpur', label: 'Kanpur' },
  { value: 'kochi', label: 'Kochi', bms: 'kochi' }, { value: 'kolkata', label: 'Kolkata', bms: 'kolkata' }, { value: 'kozhikode', label: 'Kozhikode' },
  { value: 'kurnool', label: 'Kurnool' }, { value: 'lucknow', label: 'Lucknow' }, { value: 'ludhiana', label: 'Ludhiana' }, { value: 'madurai', label: 'Madurai' },
  { value: 'mangalore', label: 'Mangaluru' }, { value: 'mumbai', label: 'Mumbai', bms: 'mumbai' }, { value: 'mysuru', label: 'Mysuru' }, { value: 'nagpur', label: 'Nagpur' },
  { value: 'nashik', label: 'Nashik' }, { value: 'nellore', label: 'Nellore' }, { value: 'patna', label: 'Patna' }, { value: 'pune', label: 'Pune', bms: 'pune' },
  { value: 'raipur', label: 'Raipur' }, { value: 'rajahmundry', label: 'Rajahmundry' }, { value: 'rajkot', label: 'Rajkot' }, { value: 'ranchi', label: 'Ranchi' },
  { value: 'salem', label: 'Salem' }, { value: 'siliguri', label: 'Siliguri' }, { value: 'surat', label: 'Surat' }, { value: 'thiruvananthapuram', label: 'Thiruvananthapuram' },
  { value: 'tiruchirappalli', label: 'Tiruchirappalli' }, { value: 'tirupati', label: 'Tirupati' }, { value: 'udaipur', label: 'Udaipur' }, { value: 'vadodara', label: 'Vadodara' },
  { value: 'varanasi', label: 'Varanasi' }, { value: 'vijayawada', label: 'Vijayawada' }, { value: 'vizag', label: 'Visakhapatnam' }, { value: 'warangal', label: 'Warangal' },
];
/** For anyone whose city is not in the list. */
export const OTHER = 'other';
export const cityLabel = (value: string | null) => (value === OTHER ? 'Another city' : cities.find((c) => c.value === value)?.label ?? null);

export function bookingLinks(value: string | null) {
  const city = cities.find((c) => c.value === value);
  return {
    BookMyShow: city?.bms ? `https://in.bookmyshow.com/explore/movies-${city.bms}` : 'https://in.bookmyshow.com/',
    District: city ? `https://www.district.in/movies/${city.value}-movie-tickets` : 'https://www.district.in/movies/',
  };
}

const DAY = 24 * 60 * 60 * 1000;
/** From two weeks before the Indian release until eight weeks after. */
export function cinemaStatus(date: string | null | undefined, now = Date.now()): 'now' | 'soon' | null {
  if (!date) return null;
  const days = (now - Date.parse(`${date}T00:00:00+05:30`)) / DAY;
  return days >= 0 && days <= 56 ? 'now' : days < 0 && days >= -14 ? 'soon' : null;
}
