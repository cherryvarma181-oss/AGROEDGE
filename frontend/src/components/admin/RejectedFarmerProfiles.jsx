import React from 'react';
import { Leaf } from 'lucide-react';
import adminService from '../../services/admin';
import RejectedProfilesTemplate from './RejectedProfilesTemplate';

const RejectedFarmerProfiles = () => {
    const fetchFarmers = async (params = {}) => {
        return await adminService.getFarmers({ status: 'Rejected', ...params });
    };

    return (
        <RejectedProfilesTemplate
            role="farmer"
            fetchData={fetchFarmers}
            detailPathPrefix="/admin/review"
            roleLabel="Farmer"
            roleIcon={<Leaf size={36} className="text-slate-400" />}
        />
    );
};

export default RejectedFarmerProfiles;
