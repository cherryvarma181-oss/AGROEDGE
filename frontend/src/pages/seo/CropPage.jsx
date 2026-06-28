import React from 'react';
import { useParams } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import { cropsData } from '../../data/indiaAgriData';

const CropPage = ({ type = 'general' }) => {
  const { crop, slug } = useParams();
  const cropId = crop || slug;
  
  const cropInfo = cropsData.find(c => c.id === cropId);

  if (!cropInfo) {
    return <div className="p-10 text-center text-white">Crop not found</div>;
  }

  // Generate dynamic metadata based on page type
  let title, description, keywords;
  
  switch(type) {
    case 'price':
        title = `${cropInfo.name} Price Today | Live Mandi Rates | Vaman`;
        description = `Check the latest ${cropInfo.name} mandi prices today. Current price is ₹${cropInfo.priceToday} per ${cropInfo.unit}. Direct farmer to buyer trading.`;
        keywords = `${cropInfo.name} price today, ${cropInfo.name} mandi rate, sell ${cropInfo.name}`;
        break;
    case 'weather':
        title = `Weather Forecast for ${cropInfo.name} Farming | Vaman`;
        description = `Get the latest weather intelligence and 30-day forecast optimized for ${cropInfo.name} cultivation.`;
        keywords = `weather for ${cropInfo.name}, ${cropInfo.name} farming weather`;
        break;
    case 'fertilizer':
        title = `Best Fertilizers for ${cropInfo.name} | Vaman Agri-Inputs`;
        description = `Discover top-rated fertilizers and nutrients to boost your ${cropInfo.name} yield. Shop direct from trusted brands.`;
        keywords = `best fertilizer for ${cropInfo.name}, ${cropInfo.name} nutrients`;
        break;
    case 'pesticide':
        title = `Best Pesticides for ${cropInfo.name} | Vaman Agri-Inputs`;
        description = `Discover top-rated pesticides to protect your ${cropInfo.name} yield. Shop direct from trusted brands.`;
        keywords = `best pesticide for ${cropInfo.name}, ${cropInfo.name} pest control`;
        break;
    case 'disease':
        title = `${cropInfo.name} Disease Management & Control | Vaman`;
        description = `Identify and treat common ${cropInfo.name} diseases. Learn organic and chemical control methods.`;
        keywords = `${cropInfo.name} diseases, treat ${cropInfo.name} fungus`;
        break;
    case 'buy':
    case 'buyers':
        title = `Buy ${cropInfo.name} Directly from Farmers | Vaman Marketplace`;
        description = `Connect with verified farmers and buy high-quality ${cropInfo.name} at the best mandi rates. Zero middlemen.`;
        keywords = `buy ${cropInfo.name}, wholesale ${cropInfo.name}`;
        break;
    case 'sell':
    case 'sellers':
        title = `Sell ${cropInfo.name} at Best Prices | Vaman`;
        description = `List your ${cropInfo.name} on Vaman and get bids from verified buyers across India. Get paid instantly.`;
        keywords = `sell ${cropInfo.name}, ${cropInfo.name} buyers`;
        break;
    default:
        title = `${cropInfo.name} Farming Guide & Market Prices | Vaman`;
        description = `Complete guide on ${cropInfo.name} (${cropInfo.scientificName}) farming. Learn about prices, diseases, and best practices.`;
        keywords = `${cropInfo.name} farming, grow ${cropInfo.name}`;
  }

  // Schema Implementation
  const breadcrumbs = [
    { name: 'Home', url: 'https://vamancropscience.com' },
    { name: cropInfo.category, url: `https://vamancropscience.com/category/${cropInfo.category.toLowerCase()}` },
    { name: cropInfo.name, url: `https://vamancropscience.com/crop/${cropInfo.id}` }
  ];

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: title,
      description: description,
      author: {
        '@type': 'Organization',
        name: 'Vaman Crop Science'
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
        breadcrumbs={breadcrumbs}
      />
      
      <div className="max-w-7xl mx-auto">
        <p className="text-xs font-black tracking-widest text-[#84cc16] uppercase mb-2">{type} INSIGHTS</p>
        <h1 className="text-4xl md:text-6xl font-black mb-6 text-white font-display uppercase tracking-tight">
          {title.split('|')[0].trim()}
        </h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-12">
          <div className="lg:col-span-2 space-y-8">
            <section className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-xl">
              <h2 className="text-2xl font-bold mb-4 text-[#84cc16]">Overview</h2>
              <p className="text-gray-300 leading-relaxed text-lg">{description}</p>
              <div className="mt-6 flex flex-wrap gap-4">
                <span className="px-4 py-2 bg-white/10 rounded-full text-xs font-bold uppercase tracking-wider text-gray-300">
                  Scientific Name: {cropInfo.scientificName}
                </span>
                <span className="px-4 py-2 bg-white/10 rounded-full text-xs font-bold uppercase tracking-wider text-gray-300">
                  Category: {cropInfo.category}
                </span>
              </div>
            </section>
            
            <section className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-xl">
              <h2 className="text-2xl font-bold mb-4 text-[#84cc16]">Market Intelligence</h2>
              <p className="text-gray-300 leading-relaxed text-lg">
                Vaman's AI connects {cropInfo.name} farmers with buyers across India. Maximize your agricultural potential by utilizing data-driven insights tailored to your local environment.
              </p>
            </section>
          </div>

          <div className="space-y-6">
            <div className="bg-gradient-to-br from-[#84cc16]/20 to-[#4d7c0f]/20 border border-[#84cc16]/30 rounded-3xl p-8 backdrop-blur-xl">
              <h3 className="text-[10px] font-black tracking-widest text-white/70 uppercase mb-2">Live Average Price</h3>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-black text-white font-display tracking-tight">₹{cropInfo.priceToday}</span>
                <span className="text-gray-400 font-semibold">/ {cropInfo.unit}</span>
              </div>
              <button className="w-full mt-8 bg-[#84cc16] hover:bg-[#65a30d] text-white font-black uppercase tracking-wider py-4 rounded-full transition-all shadow-lg hover:shadow-xl hover:-translate-y-1">
                {type === 'buy' || type === 'buyers' ? 'Find Sellers' : 'Explore Market'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CropPage;
