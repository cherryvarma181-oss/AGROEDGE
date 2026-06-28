import React from 'react';
import { Truck } from 'lucide-react';
import adminService from '../../services/admin';
import RejectedProfilesTemplate from './RejectedProfilesTemplate';

const RejectedTransporters = () => {
    const fetchTransporters = async (params = {}) => {
        return await adminService.getTransporters({ status: 'REJECTED', ...params });
    };

    return (
        <RejectedProfilesTemplate
            role="transporter"
            fetchData={fetchTransporters}
            detailPathPrefix="/admin/transporter-review"
            roleLabel="Transporter"
            roleIcon={<Truck size={36} className="text-slate-400" />}
        />
    );
};

export default RejectedTransporters;
