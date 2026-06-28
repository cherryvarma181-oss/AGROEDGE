import React from 'react';
import { useParams, Link } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import { statesData, cropsData } from '../../data/seoMockData';

const StatePage = ({ type = 'general' }) => {
  const { state, slug, crop, location } = useParams();
  
  // Resolve location/state identifier
  const locId = state || slug || location;
  const stateInfo = statesData.find(s => s.id === locId);
  const cropInfo = crop ? cropsData.find(c => c.id === crop) : null;

  if (!stateInfo && type !== 'weather-home') {
    return <div className="p-10 text-center text-white">Location not found</div>;
  }

  // Handle generic weather home
  if (type === 'weather-home') {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white pt-24 pb-12 px-4">
        <SEO 
          title="Agriculture Weather Forecast | Vaman"
          description="Check live weather forecasts, rainfall predictions, and agriculture weather advisories across India."
        />
        <div className="max-w-7xl mx-auto">
          <h1 className="text-4xl font-bold mb-6 text-[#84cc16]">Agriculture Weather Forecast</h1>
          <p className="text-gray-400 mb-8">Select your state for local weather advisories:</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {statesData.map(s => (
              <Link key={s.id} to={`/weather/${s.id}`} className="bg-white/5 border border-white/10 p-4 rounded-xl hover:bg-white/10 transition-colors">
                {s.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Generate dynamic metadata
  let title = '';
  let description = '';
  let heading = '';

  if (type === 'price' && cropInfo) {
    title = `${cropInfo.name} Price in ${stateInfo.name} Today | Mandi Rates | Vaman`;
    description = `Live ${cropInfo.name} mandi rates in ${stateInfo.name}. Find local buyers and sellers for ${cropInfo.name} across ${stateInfo.name} districts.`;
    heading = `${cropInfo.name} Price in ${stateInfo.name} Today`;
  } else if (type === 'weather') {
    title = `Agriculture Weather Forecast in ${stateInfo.name} | Vaman`;
    description = `Live weather forecast and agriculture advisories for farmers in ${stateInfo.name}. Check rainfall, humidity, and temperature for crop planning.`;
    heading = `${stateInfo.name} Agriculture Weather Forecast`;
  } else {
    title = `Agriculture in ${stateInfo.name} | Crop Prices & Market Insights | Vaman`;
    description = stateInfo.description;
    heading = `Agriculture Overview: ${stateInfo.name}`;
  }

  const breadcrumbs = [
    { name: 'Home', url: 'https://vamancropscience.com' }
  ];

  if (type === 'price' && cropInfo) {
    breadcrumbs.push({ name: 'Crop Prices', url: 'https://vamancropscience.com/crop-prices' });
    breadcrumbs.push({ name: cropInfo.name, url: `https://vamancropscience.com/crop-prices/${cropInfo.id}` });
    breadcrumbs.push({ name: stateInfo.name, url: `https://vamancropscience.com/crop-prices/${cropInfo.id}/${stateInfo.id}` });
  } else if (type === 'weather') {
    breadcrumbs.push({ name: 'Weather', url: 'https://vamancropscience.com/weather' });
    breadcrumbs.push({ name: stateInfo.name, url: `https://vamancropscience.com/weather/${stateInfo.id}` });
  } else {
    breadcrumbs.push({ name: stateInfo.name, url: `https://vamancropscience.com/${stateInfo.id}` });
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white pt-24 pb-12 px-4 sm:px-6 lg:px-8">
      <SEO 
        title={title}
        description={description}
        breadcrumbs={breadcrumbs}
      />
      
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl md:text-5xl font-bold mb-6 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
          {heading}
        </h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <section className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-sm">
              <h2 className="text-2xl font-semibold mb-4 text-[#84cc16]">
                {type === 'weather' ? 'Weather Advisory' : 'Market Overview'}
              </h2>
              <p className="text-gray-300 leading-relaxed text-lg">{stateInfo.description}</p>
            </section>

            {type !== 'weather' && (
              <section className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-sm">
                <h2 className="text-2xl font-semibold mb-4 text-[#84cc16]">Top Districts in {stateInfo.name}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {stateInfo.districts.map(district => (
                    <Link 
                      key={district} 
                      to={`/${stateInfo.id}/${district}`}
                      className="bg-white/5 border border-white/10 p-3 rounded-lg text-center hover:bg-white/10 transition-colors capitalize text-gray-300"
                    >
                      {district.replace('-', ' ')}
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>

          <div className="space-y-6">
            <div className="bg-gradient-to-br from-blue-500/20 to-blue-900/20 border border-blue-500/30 rounded-2xl p-6 backdrop-blur-sm">
              <h3 className="text-lg font-medium text-gray-300 mb-2">Local Weather Quick Look</h3>
              <div className="flex items-center gap-4 mt-4">
                <div className="text-5xl">⛅</div>
                <div>
                  <div className="text-2xl font-bold text-white">32°C</div>
                  <div className="text-blue-400">Partly Cloudy</div>
                </div>
              </div>
              <p className="text-sm text-gray-400 mt-4">Ideal conditions for current kharif crops. No rain expected in the next 48 hours.</p>
            </div>

            {type !== 'price' && (
              <div className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-sm">
                <h3 className="text-xl font-semibold mb-4 text-white">Major Crops</h3>
                <div className="flex flex-wrap gap-2">
                  {stateInfo.topCrops.map(tc => (
                    <span key={tc} className="px-3 py-1 bg-[#84cc16]/20 text-[#84cc16] border border-[#84cc16]/30 rounded-full text-sm">
                      {tc}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StatePage;
