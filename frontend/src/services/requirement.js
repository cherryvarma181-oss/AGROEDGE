import api from './auth';

const requirementService = {
  createRequirement: async (data) => {
    const response = await api.post('/market/requirements', data);
    return response.data;
  },
  getRequirements: async (filters = {}) => {
    const response = await api.get('/market/requirements', { params: filters });
    return response.data;
  },
  getMyRequirements: async () => {
    const response = await api.get('/market/requirements/my');
    return response.data;
  },
  getMatches: async (requirementId) => {
    const response = await api.get(`/market/requirements/${requirementId}/matches`);
    return response.data;
  }
};

export default requirementService;
