import React, { useState, useEffect } from 'react';
import { Plus, MapPin, Trash2, Check, Star, Home, Briefcase, Warehouse, Map as MapIcon, Loader2, ChevronRight, X } from 'lucide-react';
import { addressService } from '../../services/address';
import AddressPicker from './AddressPicker';
import { toast } from 'react-hot-toast';

const AddressManager = ({ role = 'buyer' }) => {
  const isThemeBlue = role === 'seller' || role === 'buyer';
  const primaryText = isThemeBlue ? 'text-[#153f86]' : 'text-emerald-500';
  const primaryBg = isThemeBlue ? 'bg-[#153f86]' : 'bg-emerald-500';
  const primaryHoverBg = isThemeBlue ? 'hover:bg-[#0f2d63]' : 'hover:bg-emerald-600';
  const primaryBorder = isThemeBlue ? 'border-[#153f86]' : 'border-emerald-500';
  const primaryLightBg = isThemeBlue ? 'bg-[#eaeffa]' : 'bg-emerald-50';
  const primaryLightBorder = isThemeBlue ? 'border-[#b3c8ee]' : 'border-emerald-100';
  const primaryRingBg = isThemeBlue ? 'ring-[#eaeffa]' : 'ring-emerald-50';
  const primaryShadow = isThemeBlue ? 'shadow-[#153f86]/20' : 'shadow-emerald-200';
  const primaryLightHoverBg = isThemeBlue ? 'hover:bg-[#eaeffa]' : 'hover:bg-emerald-50';

  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPicker, setShowPicker] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);

  const fetchAddresses = async () => {
    try {
      const res = await addressService.getAddresses();
      setAddresses(res.data);
    } catch (err) {
      console.error('Failed to fetch addresses:', err);
      toast.error('Could not load addresses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAddresses();
  }, []);

  const handleSaveAddress = async (details) => {
    try {
      if (editingAddress) {
        await addressService.updateAddress(editingAddress.id, details);
        toast.success('Address updated!');
      } else {
        await addressService.createAddress(details);
        toast.success('Address saved!');
      }
      setShowPicker(false);
      setEditingAddress(null);
      fetchAddresses();
    } catch (err) {
      console.error('Failed to save address:', err);
      toast.error('Failed to save address');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this address?')) return;
    try {
      await addressService.deleteAddress(id);
      toast.success('Address deleted');
      fetchAddresses();
    } catch (err) {
      toast.error('Failed to delete address');
    }
  };

  const handleSetDefault = async (id) => {
    try {
      await addressService.setDefault(id);
      toast.success('Default address updated');
      fetchAddresses();
    } catch (err) {
      toast.error('Failed to set default');
    }
  };

  const getLabelIcon = (label) => {
    switch (label) {
      case 'Home': return Home;
      case 'Office': return Briefcase;
      case 'Warehouse': return Warehouse;
      default: return MapIcon;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className={`w-8 h-8 ${isThemeBlue ? 'text-[#153f86]' : 'text-emerald-500'} animate-spin`} />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 p-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-800 tracking-tight">Saved Addresses</h2>
          <p className="text-slate-500 font-medium">Manage your delivery and pickup locations</p>
        </div>
        <button
          onClick={() => {
            setEditingAddress(null);
            setShowPicker(true);
          }}
          className={`flex items-center justify-center gap-2 px-6 py-3 ${primaryBg} ${primaryHoverBg} text-white font-bold rounded-2xl shadow-lg ${primaryShadow} transition-all active:scale-95`}
        >
          <Plus className="w-5 h-5" />
          ADD NEW ADDRESS
        </button>
      </div>

      {/* Address List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {addresses.length === 0 ? (
          <div className="col-span-full py-16 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 flex flex-col items-center text-center">
            <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mb-4">
              <MapPin className="w-8 h-8 text-slate-300" />
            </div>
            <h3 className="font-bold text-slate-800">No saved addresses</h3>
            <p className="text-slate-500 max-w-xs mt-2">Add your home, office or warehouse for faster checkouts and listings.</p>
          </div>
        ) : (
          addresses.map((addr) => {
            const Icon = getLabelIcon(addr.label);
            return (
              <div 
                key={addr.id} 
                className={`group relative bg-white p-6 rounded-3xl border-2 transition-all hover:shadow-xl hover:shadow-slate-100 ${
                  addr.is_default ? `${primaryBorder} ring-4 ${primaryRingBg}` : 'border-slate-100'
                }`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-3 rounded-2xl ${addr.is_default ? `${primaryBg} text-white` : 'bg-slate-50 text-slate-400'}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="flex items-center gap-2">
                    {addr.is_default && (
                      <span className={`px-3 py-1 ${primaryBg} text-white text-[10px] font-black uppercase tracking-widest rounded-full shadow-sm ${primaryShadow}`}>
                        DEFAULT
                      </span>
                    )}
                    <button 
                      onClick={() => {
                        setEditingAddress(addr);
                        setShowPicker(true);
                      }}
                      className={`p-2 text-slate-400 ${isThemeBlue ? 'hover:text-[#153f86]' : 'hover:text-emerald-500'} ${primaryLightHoverBg} rounded-lg transition-colors`}
                    >
                      <Plus className="w-4 h-4 rotate-45 scale-125" /> {/* Use as edit icon workaround or just Use Edit */}
                    </button>
                    <button 
                      onClick={() => handleDelete(addr.id)}
                      className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <h4 className="font-black text-slate-800 flex items-center gap-2 uppercase tracking-wide text-sm">
                    {addr.label || 'Other'}
                  </h4>
                  <p className="text-slate-600 font-medium line-clamp-2">
                    {addr.house_no && `${addr.house_no}, `}
                    {addr.street && `${addr.street}, `}
                    {addr.area && `${addr.area}, `}
                    {addr.city}, {addr.state} - {addr.pincode}
                  </p>
                  {addr.landmark && (
                    <p className="text-slate-400 text-xs font-bold mt-2 flex items-center gap-1">
                      <Star className="w-3 h-3 fill-slate-300" />
                      Near {addr.landmark}
                    </p>
                  )}
                </div>

                {!addr.is_default && (
                  <button 
                    onClick={() => handleSetDefault(addr.id)}
                    className={`mt-6 w-full py-2.5 bg-slate-50 ${primaryLightHoverBg} text-slate-500 ${isThemeBlue ? 'hover:text-[#153f86]' : 'hover:text-emerald-600'} font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    SET AS DEFAULT
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Picker Modal */}
      {showPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="font-black text-xl text-slate-800">
                {editingAddress ? 'Edit Address' : 'Select New Location'}
              </h3>
              <button 
                onClick={() => setShowPicker(false)}
                className="p-2 hover:bg-white rounded-xl transition-colors shadow-sm"
              >
                <X className="w-6 h-6 text-slate-400" />
              </button>
            </div>
            <div className="p-6">
              <AddressPicker 
                role={role} 
                initialAddress={editingAddress}
                onSelect={handleSaveAddress} 
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AddressManager;
