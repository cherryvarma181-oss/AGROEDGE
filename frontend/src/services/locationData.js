import { Country, State, City } from 'country-state-city';

export const locationData = {
    // Get all countries in the world
    getAllCountries: () => {
        return Country.getAllCountries().map(country => ({
            name: country.name,
            isoCode: country.isoCode,
            flag: country.flag
        }));
    },

    // Get states by country ISO code
    getStatesByCountry: (countryCode) => {
        if (!countryCode) return [];
        return State.getStatesOfCountry(countryCode).map(state => ({
            name: state.name,
            isoCode: state.isoCode
        }));
    },

    // Get cities/districts by state ISO code and country ISO code
    getDistrictsByState: (countryCode, stateCode) => {
        if (!countryCode || !stateCode) return [];
        return City.getCitiesOfState(countryCode, stateCode).map(city => city.name);
    },

    // Global pincode lookup with multi-service fallback
    lookupPincode: async (countryName, pincode) => {
        if (!countryName || !pincode) return null;

        const country = Country.getAllCountries().find(c => c.name === countryName);
        if (!country) return null;

        const isoCode = country.isoCode.toLowerCase();

        // 1. Specialized lookup for India (Superior village coverage + Coordinate Sync)
        if (isoCode === 'in') {
            try {
                const [inRes, zipRes] = await Promise.all([
                    fetch(`https://api.postalpincode.in/pincode/${pincode}`),
                    fetch(`https://api.zippopotam.us/in/${pincode}`).catch(() => null)
                ]);

                if (inRes.ok) {
                    const data = await inRes.json();
                    if (data[0].Status === 'Success') {
                        const pos = data[0].PostOffice;

                        // Try to get coordinates from Zippopotam if available
                        let coords = { lat: null, lng: null };
                        if (zipRes && zipRes.ok) {
                            const zipData = await zipRes.json();
                            if (zipData.places?.[0]) {
                                coords.lat = zipData.places[0].latitude;
                                coords.lng = zipData.places[0].longitude;
                            }
                        }

                        return {
                            country: countryName,
                            'post code': pincode,
                            places: pos.map(p => ({
                                'place name': p.Name,
                                latitude: coords.lat,
                                longitude: coords.lng,
                                state: p.State,
                                district: p.District
                            }))
                        };
                    }
                }
            } catch (e) { console.warn("Indian Postal API failed, falling back..."); }
        }

        // 2. Try Zippopotam (Fast & Clean, covers ~70 countries)
        try {
            const zipRes = await fetch(`https://api.zippopotam.us/${isoCode}/${pincode}`);
            if (zipRes.ok) {
                const data = await zipRes.json();
                if (data && data.places) return data;
            }
        } catch (e) {
            console.warn("Zippopotam failed, trying fallback...");
        }

        // 3. Fallback to Nominatim (OpenStreetMap) for Universal coverage
        try {
            const nomRes = await fetch(`https://nominatim.openstreetmap.org/search?postalcode=${pincode}&countrycodes=${isoCode}&format=json&addressdetails=1`);
            if (nomRes.ok) {
                const data = await nomRes.json();
                if (data && data.length > 0) {
                    return {
                        country: countryName,
                        'post code': pincode,
                        places: data.map(item => ({
                            'place name': item.address.village || item.address.suburb || item.address.town || item.address.city || item.address.hamlet || item.display_name.split(',')[0],
                            latitude: item.lat,
                            longitude: item.lon,
                            state: item.address.state || item.address.province || '',
                            district: item.address.county || item.address.city_district || item.address.city || item.address.state_district || ''
                        }))
                    };
                }
            }
        } catch (error) {
            console.error("Global pincode lookup failed:", error);
        }
        return null;
    }
};
