import React from 'react';
import { useParams, Navigate, Link } from 'react-router-dom';
import { cropsData, statesData } from '../../data/indiaAgriData';
import { blogsData } from '../../data/blogData';
import CropPage from './CropPage';
import StatePage from './StatePage';
import SEO from '../../components/common/SEO';

const GenericSlugPage = ({ type }) => {
  const { slug } = useParams();

  // If this is explicitly a blog route, render the blog post
  if (type === 'blog') {
    const blogInfo = blogsData.find((b) => b.id === slug);
    
    if (!blogInfo) {
      return (
        <div className="min-h-screen bg-[#0a0a0a] pt-32 text-center text-white">
          <h1 className="text-3xl font-bold">Blog Post Not Found</h1>
          <Link to="/blog" className="text-[#84cc16] mt-4 inline-block hover:underline">Return to Blog Hub</Link>
        </div>
      );
    }

    // Schema Implementation for the Article
    const schema = [{
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: blogInfo.title,
      description: blogInfo.excerpt,
      author: {
        '@type': 'Person',
        name: blogInfo.author
      },
      datePublished: blogInfo.date,
      publisher: {
        '@type': 'Organization',
        name: 'Vaman Crop Science',
        logo: {
          '@type': 'ImageObject',
          url: 'https://vamancropscience.com/vaman-favicon1.png'
        }
      }
    }];

    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white pt-24 pb-12 px-4 sm:px-6 lg:px-8 font-sans">
        <SEO 
          title={`${blogInfo.title} | Vaman Agri Blog`}
          description={blogInfo.excerpt}
          keywords={blogInfo.tags.join(', ')}
          schema={schema}
        />
        
        <div className="max-w-4xl mx-auto">
          <Link to="/blog" className="text-[#84cc16] hover:text-[#65a30d] font-semibold text-sm mb-8 inline-flex items-center gap-2 transition-colors">
            &larr; Back to all articles
          </Link>
          
          <header className="mb-12 border-b border-white/10 pb-8">
            <div className="flex items-center gap-3 mb-6">
              <span className="bg-[#84cc16]/20 text-[#84cc16] px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                {blogInfo.category}
              </span>
              <span className="text-gray-500 text-sm font-medium">
                {new Date(blogInfo.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}
              </span>
              <span className="text-gray-500 text-sm font-medium">&bull; {blogInfo.readTime}</span>
            </div>
            
            <h1 className="text-4xl md:text-6xl font-black text-white leading-tight font-display tracking-tight mb-6">
              {blogInfo.title}
            </h1>
            
            <div className="flex items-center gap-3 text-gray-400">
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#84cc16] to-[#4d7c0f] flex items-center justify-center text-white font-bold">
                {blogInfo.author.charAt(0)}
              </div>
              <div>
                <p className="font-semibold text-white">{blogInfo.author}</p>
                <p className="text-xs">Vaman Contributor</p>
              </div>
            </div>
          </header>

          <article className="prose prose-invert prose-lg max-w-none text-gray-300">
            {blogInfo.content.trim().split('\n\n').map((paragraph, index) => {
              if (paragraph.startsWith('### ')) {
                return <h3 key={index} className="text-2xl font-bold text-white mt-10 mb-4">{paragraph.replace('### ', '')}</h3>;
              }
              if (paragraph.startsWith('- ')) {
                const listItems = paragraph.split('\n').map((item, i) => (
                  <li key={i} className="ml-6 list-disc mb-2">{item.replace('- ', '')}</li>
                ));
                return <ul key={index} className="mb-6">{listItems}</ul>;
              }
              if (paragraph.startsWith('1. ')) {
                const listItems = paragraph.split('\n').map((item, i) => (
                  <li key={i} className="ml-6 list-decimal mb-2">{item.replace(/^\d+\.\s/, '')}</li>
                ));
                return <ol key={index} className="mb-6">{listItems}</ol>;
              }
              if (paragraph.startsWith('*') && paragraph.endsWith('*')) {
                return <p key={index} className="italic text-[#84cc16] border-l-4 border-[#84cc16] pl-4 py-2 my-6 bg-white/5">{paragraph.replace(/\*/g, '')}</p>;
              }
              return <p key={index} className="mb-6 leading-relaxed">{paragraph}</p>;
            })}
          </article>
          
          <div className="mt-16 pt-8 border-t border-white/10">
            <h4 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">Tags</h4>
            <div className="flex flex-wrap gap-2">
              {blogInfo.tags.map(tag => (
                <span key={tag} className="px-3 py-1 bg-white/5 border border-white/10 rounded text-sm text-gray-300 hover:bg-white/10 transition-colors cursor-pointer">
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Legacy Generic Routing (Backward compatibility)
  const isCrop = cropsData.find((c) => c.id === slug);
  if (isCrop) {
    return <CropPage />;
  }

  const isState = statesData.find((s) => s.id === slug);
  if (isState) {
    return <StatePage />;
  }

  // Fallback
  return <Navigate to="/marketplace" replace />;
};

export default GenericSlugPage;
