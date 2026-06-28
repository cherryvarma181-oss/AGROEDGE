import React from 'react';
import { Link } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import { cropsData } from '../../data/indiaAgriData';
import { blogsData } from '../../data/blogData';

const ProductCategoryPage = ({ category }) => {
  // If this is the Blog page
  if (category === 'Agriculture Blog') {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white pt-24 pb-12 px-4 sm:px-6 lg:px-8">
        <SEO 
          title="Agriculture Blog & Market Insights | Vaman"
          description="Read the latest agriculture news, market trends, crop price forecasts, and farming guides on the Vaman Blog."
        />
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h1 className="text-4xl md:text-6xl font-black mb-4 bg-gradient-to-r from-[#84cc16] to-[#4d7c0f] bg-clip-text text-transparent font-display uppercase tracking-tight">
              Vaman Intelligence Hub
            </h1>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto">
              Expert insights, live market analysis, and farming strategies to help you maximize your yield and profits.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {blogsData.map(blog => (
              <Link to={`/blog/${blog.id}`} key={blog.id} className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden hover:border-[#84cc16]/50 transition-all hover:-translate-y-2 group flex flex-col">
                <div className="p-8 flex-1 flex flex-col">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-xs font-bold text-[#84cc16] uppercase tracking-wider">{blog.category}</span>
                    <span className="text-xs text-gray-500">{blog.readTime}</span>
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-4 leading-snug group-hover:text-[#84cc16] transition-colors">{blog.title}</h3>
                  <p className="text-gray-400 mb-6 leading-relaxed flex-1">{blog.excerpt}</p>
                  
                  <div className="mt-auto pt-6 border-t border-white/10 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#84cc16] to-[#4d7c0f] flex items-center justify-center text-white font-bold text-xs">
                      {blog.author.charAt(0)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{blog.author}</p>
                      <p className="text-xs text-gray-500">{new Date(blog.date).toLocaleDateString('en-IN')}</p>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Original fallback for other categories like Buy/Sell/Inputs
  const title = `Buy Best ${category} in India | Top Agricultural Products | Vaman`;
  const description = `Shop high-quality ${category.toLowerCase()} online at Vaman Crop Science. Direct delivery, expert advisory, and best prices for farmers across India.`;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white pt-24 pb-12 px-4 sm:px-6 lg:px-8">
      <SEO 
        title={title}
        description={description}
      />
      
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-[#84cc16] to-[#4d7c0f] bg-clip-text text-transparent">
            {category} Hub
          </h1>
          <p className="text-xl text-gray-400 max-w-2xl mx-auto">
            Browse our premium selection of {category.toLowerCase()} designed to maximize your crop yield.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="col-span-full text-center text-gray-500 py-20 bg-white/5 rounded-3xl border border-white/10">
                <p className="text-2xl font-bold mb-2">Marketplace integration in progress</p>
                <p>Top {category.toLowerCase()} vendors are currently onboarding.</p>
            </div>
        </div>
      </div>
    </div>
  );
};

export default ProductCategoryPage;
