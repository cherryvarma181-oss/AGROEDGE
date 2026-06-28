import React from 'react';
import { Users } from 'lucide-react';
import adminService from '../../services/admin';
import RejectedProfilesTemplate from './RejectedProfilesTemplate';

const RejectedSellerProfiles = () => {
    const fetchSellers = async (params = {}) => {
        return await adminService.getSellers({ status: 'Rejected', ...params });
    };

    return (
        <RejectedProfilesTemplate
            role="seller"
            fetchData={fetchSellers}
            detailPathPrefix="/admin/seller-review"
            roleLabel="Seller"
            roleIcon={<Users size={36} className="text-slate-400" />}
        />
    );
};

export default RejectedSellerProfiles;
