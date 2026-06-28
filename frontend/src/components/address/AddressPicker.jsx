import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GoogleMap, useJsApiLoader, Marker, Autocomplete } from '@react-google-maps/api';
import { MapPin, Search, Navigation, Check, X, Loader2, Home, Briefcase, Warehouse, Map as MapIcon } from 'lucide-react';
import { logisticsService } from '../../services/logistics';

const mapContainerStyle = {
  width: '100%',
  height: '350px',
  borderRadius: '16px',
};

const center = {
  lat: 17.3850, // Default to Hyderabad
  lng: 78.4867,
};

const AddressPicker = ({ onSelect, initialAddress = null, role = 'buyer' }) => {
  const [mapsApiKey, setMapsApiKey] = useState(null);
  const [loadingKey, setLoadingKey] = useState(true);

  useEffect(() => {
    const fetchKey = async () => {
      try {
        const res = await logisticsService.getMapsConfig();
        if (res.data && res.data.key) {
          setMapsApiKey(res.data.key);
        }
      } catch (err) {
        console.error('Failed to fetch maps config:', err);
      } finally {
        setLoadingKey(false);
      }
    };
    fetchKey();
  }, []);

  if (loadingKey) {
    const isThemeBlue = role === 'seller' || role === 'buyer';
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
        <Loader2 className={`w-8 h-8 ${isThemeBlue ? 'text-[#153f86]' : 'text-emerald-500'} animate-spin`} />
        <p className="mt-4 text-slate-500 font-medium">Loading Map Engine...</p>
      </div>
    );
  }

  if (!mapsApiKey) {
    return (
      <div className="p-6 bg-red-50 rounded-2xl text-red-600 flex items-center gap-3">
        <X className="w-5 h-5" />
        <p className="font-medium">Map configuration missing. Please contact support.</p>
      </div>
    );
  }

  return <AddressPickerContent onSelect={onSelect} initialAddress={initialAddress} role={role} mapsApiKey={mapsApiKey} />;
};

const LIBRARIES = ['places', 'geometry'];

const AddressPickerContent = ({ onSelect, initialAddress, role, mapsApiKey }) => {
  const isThemeBlue = role === 'seller' || role === 'buyer';
  const primaryText = isThemeBlue ? 'text-[#153f86]' : 'text-emerald-600';
  const primaryBg = isThemeBlue ? 'bg-[#153f86]' : 'bg-emerald-500';
  const primaryHoverBg = isThemeBlue ? 'hover:bg-[#0f2d63]' : 'hover:bg-emerald-600';
  const primaryBorder = isThemeBlue ? 'border-[#153f86]' : 'border-emerald-500';
  const primaryLightBg = isThemeBlue ? 'bg-[#eaeffa]' : 'bg-emerald-50';
  const primaryLightBorder = isThemeBlue ? 'border-[#b3c8ee]' : 'border-emerald-100';
  const primaryFocusBorder = isThemeBlue ? 'focus:border-[#153f86]' : 'focus:border-emerald-500';
  const primaryShadow = isThemeBlue ? 'shadow-[#153f86]/20' : 'shadow-emerald-200';
  const primaryHoverBorder = isThemeBlue ? 'hover:border-[#153f86]/30' : 'hover:border-emerald-200';

  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: mapsApiKey,
    libraries: LIBRARIES,
  });

  const [map, setMap] = useState(null);
  const [autocomplete, setAutocomplete] = useState(null);
  const [markerPos, setMarkerPos] = useState(initialAddress?.latitude ? { lat: initialAddress.latitude, lng: initialAddress.longitude } : center);
  const [addressDetails, setAddressDetails] = useState(initialAddress || {
    label: '',
    house_no: '',
    street: '',
    landmark: '',
    area: '',
    city: '',
    district: '',
    state: '',
    pincode: '',
    place_id: '',
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);

  const onMapLoad = useCallback((mapInstance) => {
    setMap(mapInstance);
    if (initialAddress?.latitude) {
      mapInstance.panTo({ lat: initialAddress.latitude, lng: initialAddress.longitude });
    }
  }, [initialAddress]);

  const onAutocompleteLoad = (autocompleteInstance) => {
    setAutocomplete(autocompleteInstance);
  };

  const onPlaceChanged = () => {
    if (autocomplete !== null) {
      const place = autocomplete.getPlace();
      if (!place.geometry || !place.geometry.location) return;

      const lat = place.geometry.location.lat();
      const lng = place.geometry.location.lng();
      const newPos = { lat, lng };

      setMarkerPos(newPos);
      map.panTo(newPos);
      map.setZoom(17);

      extractAddressDetails(place, newPos);
    }
  };

  const extractAddressDetails = (place, coords) => {
    const components = place.address_components || [];
    const details = {
      latitude: coords.lat,
      longitude: coords.lng,
      place_id: place.place_id,
      formatted_address: place.formatted_address,
    };

    components.forEach(c => {
      const types = c.types;
      if (types.includes('street_number')) details.house_no = c.long_name;
      if (types.includes('route')) details.street = c.long_name;
      if (types.includes('sublocality_level_1') || types.includes('neighborhood')) details.area = c.long_name;
      if (types.includes('locality')) details.city = c.long_name;
      if (types.includes('administrative_area_level_3')) details.district = c.long_name;
      if (types.includes('administrative_area_level_1')) details.state = c.long_name;
      if (types.includes('postal_code')) details.pincode = c.long_name;
    });

    setAddressDetails(prev => ({ ...prev, ...details }));
    setIsConfirming(true);
  };

  const onMarkerDragEnd = async (e) => {
    const lat = e.latLng.lat();
    const lng = e.latLng.lng();
    const newPos = { lat, lng };
    setMarkerPos(newPos);
    
    // Reverse Geocode
    if (window.google) {
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ location: newPos }, (results, status) => {
        if (status === 'OK' && results[0]) {
          extractAddressDetails(results[0], newPos);
        }
      });
    }
  };

  const handleConfirm = () => {
    onSelect({ ...addressDetails, latitude: markerPos.lat, longitude: markerPos.lng, role });
  };

  const labels = [
    { id: 'Home', icon: Home, color: 'bg-blue-100 text-blue-600' },
    { id: 'Office', icon: Briefcase, color: 'bg-emerald-100 text-emerald-600' },
    { id: 'Warehouse', icon: Warehouse, color: 'bg-orange-100 text-orange-600' },
    { id: 'Other', icon: MapIcon, color: 'bg-slate-100 text-slate-600' },
  ];

  if (!isLoaded) return null;

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <div className="relative z-10">
        <Autocomplete
          onLoad={onAutocompleteLoad}
          onPlaceChanged={onPlaceChanged}
        >
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search for your building, street or area..."
              className={`w-full pl-12 pr-4 py-4 bg-white border-2 border-slate-100 rounded-2xl shadow-sm ${primaryFocusBorder} focus:ring-0 transition-all text-slate-700 font-medium`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </Autocomplete>
      </div>

      {/* Map View */}
      <div className="relative rounded-2xl overflow-hidden border-2 border-slate-100 shadow-inner bg-slate-50">
        <GoogleMap
          mapContainerStyle={mapContainerStyle}
          center={markerPos}
          zoom={15}
          onLoad={onMapLoad}
          options={{
            disableDefaultUI: true,
            zoomControl: true,
            streetViewControl: false,
          }}
        >
          <Marker
            position={markerPos}
            draggable={true}
            onDragEnd={onMarkerDragEnd}
            animation={window.google.maps.Animation.DROP}
          />
        </GoogleMap>
        
        <div className="absolute bottom-4 left-4 right-4 pointer-events-none">
          <div className="bg-white/90 backdrop-blur-md p-3 rounded-xl shadow-lg border border-white/20 inline-flex items-center gap-2 pointer-events-auto">
            <Navigation className={`w-4 h-4 ${primaryText}`} />
            <span className="text-xs font-bold text-slate-700">Drag pin to adjust exact location</span>
          </div>
        </div>
      </div>

      {/* Details Form (Appears after location selected) */}
      {isConfirming && (
        <div className={`bg-white p-6 rounded-2xl border-2 ${primaryLightBorder} space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500`}>
          <div className="flex items-center gap-3 mb-2">
            <div className={`w-10 h-10 ${primaryLightBg} rounded-xl flex items-center justify-center`}>
              <MapPin className={`w-5 h-5 ${primaryText}`} />
            </div>
            <div>
              <h3 className="font-bold text-slate-800">Confirm Address</h3>
              <p className="text-sm text-slate-500">Add labels and specific details</p>
            </div>
          </div>
 
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">House / Flat No.</label>
              <input
                type="text"
                className={`w-full px-4 py-3 bg-slate-50 border-2 border-transparent rounded-xl focus:bg-white ${primaryFocusBorder} transition-all font-medium text-slate-700`}
                placeholder="e.g. 776, Rajeev Nagar"
                value={addressDetails.house_no}
                onChange={(e) => setAddressDetails({ ...addressDetails, house_no: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Landmark</label>
              <input
                type="text"
                className={`w-full px-4 py-3 bg-slate-50 border-2 border-transparent rounded-xl focus:bg-white ${primaryFocusBorder} transition-all font-medium text-slate-700`}
                placeholder="e.g. Near UPHC"
                value={addressDetails.landmark}
                onChange={(e) => setAddressDetails({ ...addressDetails, landmark: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Save address as</label>
            <div className="flex flex-wrap gap-3">
              {labels.map((label) => {
                const Icon = label.icon;
                const isSelected = addressDetails.label === label.id;
                return (
                  <button
                    key={label.id}
                    type="button"
                    onClick={() => setAddressDetails({ ...addressDetails, label: label.id })}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 transition-all font-bold text-sm ${
                      isSelected 
                        ? `${primaryBorder} ${primaryBg} text-white shadow-lg ${primaryShadow} scale-105` 
                        : `border-slate-100 bg-white text-slate-600 ${primaryHoverBorder}`
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label.id}
                  </button>
                );
              })}
            </div>
          </div>
 
          <div className="pt-2">
            <button
              type="button"
              onClick={handleConfirm}
              className={`w-full py-4 ${primaryBg} ${primaryHoverBg} text-white font-black rounded-2xl shadow-xl ${primaryShadow} transition-all flex items-center justify-center gap-3 active:scale-95`}
            >
              <Check className="w-6 h-6" />
              SAVE ADDRESS & CONTINUE
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AddressPicker;
