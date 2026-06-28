/**
 * Notification Sound Utility
 * Uses the Web Audio API to generate sounds programmatically — no audio files required.
 * All sounds respect the browser's autoplay policy (only plays after user interaction).
 */

let audioContext = null;

const getAudioContext = () => {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    // Resume if suspended (browser autoplay policy)
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
    return audioContext;
};

/**
 * Plays a short "ding-dong" notification sound.
 * Used for incoming orders, new bids, etc.
 */
export const playNotificationSound = () => {
    try {
        const ctx = getAudioContext();
        const now = ctx.currentTime;

        const playTone = (freq, startTime, duration, type = 'sine', gain = 0.8) => {
            const oscillator = ctx.createOscillator();
            const gainNode = ctx.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(ctx.destination);

            oscillator.type = type;
            oscillator.frequency.setValueAtTime(freq, startTime);

            gainNode.gain.setValueAtTime(0, startTime);
            gainNode.gain.linearRampToValueAtTime(gain, startTime + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

            oscillator.start(startTime);
            oscillator.stop(startTime + duration);
        };

        // Two-tone "ding-dong" chime
        playTone(880, now, 0.3);        // A5
        playTone(660, now + 0.2, 0.4);  // E5
    } catch (e) {
        // Silently fail if audio is not supported
    }
};

/**
 * Plays a high-pitched urgent alert for incoming transporter jobs.
 * More attention-grabbing than a simple ding.
 */
export const playUrgentAlertSound = () => {
    try {
        const ctx = getAudioContext();
        const now = ctx.currentTime;

        const playTone = (freq, startTime, duration, gain = 0.9) => {
            const oscillator = ctx.createOscillator();
            const gainNode = ctx.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(ctx.destination);

            oscillator.type = 'triangle';
            oscillator.frequency.setValueAtTime(freq, startTime);

            gainNode.gain.setValueAtTime(0, startTime);
            gainNode.gain.linearRampToValueAtTime(gain, startTime + 0.02);
            gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

            oscillator.start(startTime);
            oscillator.stop(startTime + duration);
        };

        // Three-pulse urgent beep pattern
        playTone(1200, now, 0.15);
        playTone(1200, now + 0.2, 0.15);
        playTone(1400, now + 0.4, 0.25);
    } catch (e) {
        // Silently fail
    }
};

/**
 * Plays a soft success chime (ascending notes).
 */
export const playSuccessSound = () => {
    try {
        const ctx = getAudioContext();
        const now = ctx.currentTime;

        const playTone = (freq, startTime, duration, gain = 0.7) => {
            const oscillator = ctx.createOscillator();
            const gainNode = ctx.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(ctx.destination);

            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(freq, startTime);

            gainNode.gain.setValueAtTime(0, startTime);
            gainNode.gain.linearRampToValueAtTime(gain, startTime + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

            oscillator.start(startTime);
            oscillator.stop(startTime + duration);
        };

        // Ascending success chime
        playTone(523, now, 0.15);       // C5
        playTone(659, now + 0.12, 0.15); // E5
        playTone(784, now + 0.24, 0.25); // G5
    } catch (e) {
        // Silently fail
    }
};

/**
 * Plays a subtle error/rejection sound.
 */
export const playErrorSound = () => {
    try {
        const ctx = getAudioContext();
        const now = ctx.currentTime;

        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(200, now);
        oscillator.frequency.linearRampToValueAtTime(100, now + 0.3);

        gainNode.gain.setValueAtTime(0.7, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

        oscillator.start(now);
        oscillator.stop(now + 0.3);
    } catch (e) {
        // Silently fail
    }
};
