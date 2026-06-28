import React from 'react';
import { useParams } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import { statesData, cropsData } from '../../data/indiaAgriData';

const DistrictPage = ({ type = 'general' }) => {
  const { state, district, crop } = useParams();
  
  const stateInfo = statesData.find(s => s.id === state);
  const cropInfo = crop ? cropsData.find(c => c.id === crop) : null;
  const districtName = district ? district.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) : '';

  if (!stateInfo) {
    return <div className="p-10 text-center text-white">Location not found</div>;
  }

  let title, description, keywords;

  switch(type) {
    case 'price':
        title = `${cropInfo?.name || 'Crop'} Price in ${districtName}, ${stateInfo.name} | Vaman`;
        description = `Live mandi rates for ${cropInfo?.name || 'crops'} in ${districtName}, ${stateInfo.name}. Buy and sell directly with verified farmers.`;
        keywords = `${cropInfo?.name} price in ${districtName}, ${districtName} mandi rate`;
        break;
    case 'weather':
        title = `Agriculture Weather Forecast in ${districtName}, ${stateInfo.name} | Vaman`;
        description = `Get 30-day agriculture weather intelligence for farmers in ${districtName}, ${stateInfo.name}.`;
        keywords = `weather in ${districtName}, agriculture weather ${districtName}`;
        break;
    case 'marketplace':
        title = `Agriculture Marketplace in ${districtName}, ${stateInfo.name} | Vaman`;
        description = `Connect with top farmers, buyers, and sellers in ${districtName}, ${stateInfo.name}.`;
        keywords = `agriculture marketplace ${districtName}, buy crops in ${districtName}`;
        break;
    case 'transportation':
        title = `Agriculture Transport & Logistics in ${districtName}, ${stateInfo.name} | Vaman`;
        description = `Find reliable crop transporters, trucks, and logistics in ${districtName}, ${stateInfo.name}.`;
        keywords = `crop transport ${districtName}, trucks in ${districtName}`;
        break;
    default:
        title = `Agriculture in ${districtName}, ${stateInfo.name} | Vaman`;
        description = `Discover agriculture trends, major crops, and verified farmers in ${districtName}, ${stateInfo.name}.`;
        keywords = `agriculture in ${districtName}, farmers in ${districtName}`;
  }

  // Schema Implementation
  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'Place',
      name: districtName,
      containedInPlace: {
        '@type': 'State',
        name: stateInfo.name
      }
    }
  ];

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white pt-24 pb-12 px-4 sm:px-6 lg:px-8">
      <SEO 
        title={title}
        description={description}
        keywords={keywords}
        schema={schemas}
      />
      
      <div className="max-w-7xl mx-auto text-center py-20">
        <p className="text-xs font-black tracking-widest text-[#84cc16] uppercase mb-4">{type} Hub</p>
        <h1 className="text-4xl md:text-6xl font-black mb-6 text-white font-display uppercase tracking-tight">
          {title.split('|')[0].trim()}
        </h1>
        <p className="text-xl text-gray-400 max-w-2xl mx-auto leading-relaxed">{description}</p>
        
        <div className="mt-12 flex items-center justify-center gap-4 flex-wrap">
            <button className="bg-[#84cc16] hover:bg-[#65a30d] text-white font-black uppercase tracking-wider px-8 py-4 rounded-full transition-all shadow-lg hover:shadow-xl hover:-translate-y-1">
                Explore {districtName}
            </button>
            <button className="bg-white/10 hover:bg-white/20 text-white font-black uppercase tracking-wider px-8 py-4 rounded-full transition-all shadow-lg hover:shadow-xl hover:-translate-y-1">
                Join Marketplace
            </button>
        </div>
      </div>
    </div>
  );
};

export default DistrictPage;
