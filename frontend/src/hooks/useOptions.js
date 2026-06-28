import { useState, useEffect } from 'react';
import optionsData from '../data/options.json';

/**
 * useOptions Hook
 * Returns static reference data from local options.json file.
 * 
 * @param {string|null} category - Specific category to fetch (e.g., 'genders', 'id_types'). If null, returns all.
 */
export const useOptions = (category = null) => {
    const [options, setOptions] = useState(category ? [] : null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (category) {
            setOptions(optionsData[category] || []);
        } else {
            setOptions(optionsData);
        }
        setLoading(false);
    }, [category]);

    return { options, loading, error };
};

export default useOptions;
