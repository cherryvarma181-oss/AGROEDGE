import React from 'react';
import { ShoppingBag } from 'lucide-react';
import adminService from '../../services/admin';
import RejectedProfilesTemplate from './RejectedProfilesTemplate';

const RejectedBuyerProfiles = () => {
    const fetchBuyers = async (params = {}) => {
        return await adminService.getBuyers({ status: 'Rejected', ...params });
    };

    return (
        <RejectedProfilesTemplate
            role="buyer"
            fetchData={fetchBuyers}
            detailPathPrefix="/admin/buyer-review"
            roleLabel="Buyer"
            roleIcon={<ShoppingBag size={36} className="text-slate-400" />}
        />
    );
};

export default RejectedBuyerProfiles;
