import { useEffect, useRef } from 'react';

/**
 * A hook that auto-refreshes data at a specified interval.
 * @param {Function} callback - The function to call on each tick.
 * @param {number} delay - The delay in milliseconds between ticks. Defaults to 5000ms (5 seconds).
 * @param {Array} dependencies - Additional dependencies that should trigger a reset of the interval.
 */
const useAutoRefresh = (callback, delay = 5000, dependencies = []) => {
    const savedCallback = useRef();

    // Remember the latest callback if it changes.
    useEffect(() => {
        savedCallback.current = callback;
    }, [callback]);

    // Set up the interval.
    useEffect(() => {
        // Don't schedule if no delay is specified.
        if (delay === null || delay === 0) {
            return;
        }

        const id = setInterval(() => {
            if (document.hidden) return; // Prevent background polling
            if (savedCallback.current) {
                savedCallback.current();
            }
        }, delay);

        return () => clearInterval(id);
    }, [delay, ...dependencies]);
};

export default useAutoRefresh;
