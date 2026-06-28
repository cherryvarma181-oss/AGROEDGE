import React from 'react';
import { motion, useAnimation, useDragControls } from 'framer-motion';
import { ChevronUp, ChevronDown } from 'lucide-react';

const DraggableBottomSheet = ({ children }) => {
    const controls = useAnimation();
    const dragControls = useDragControls();

    const variants = {
        collapsed: { y: 'calc(100% - 160px)' },
        half: { y: 'calc(100% - 400px)' },
        full: { y: '10%' }
    };

    const [state, setState] = React.useState('half');

    React.useEffect(() => {
        controls.start(variants[state]);
    }, [state, controls]);

    const onDragEnd = (event, info) => {
        const threshold = 100;
        if (info.velocity.y < -threshold) {
            if (state === 'collapsed') setState('half');
            else if (state === 'half') setState('full');
        } else if (info.velocity.y > threshold) {
            if (state === 'full') setState('half');
            else if (state === 'half') setState('collapsed');
        }
    };

    return (
        <motion.div
            initial="collapsed"
            animate={controls}
            variants={variants}
            transition={{ type: 'spring', damping: 30, stiffness: 250 }}
            drag="y"
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0.05}
            onDragEnd={onDragEnd}
            className={`fixed inset-x-0 bottom-0 z-50 transition-colors duration-500 bg-white/80 backdrop-blur-2xl shadow-[0_-20px_80px_rgba(0,0,0,0.1)] border-slate-200/50 rounded-t-[3.5rem] border-t overflow-hidden`}
            style={{ height: '95vh' }}
        >
            {/* Drag Handle Area */}
            <div 
                className="h-10 flex items-center justify-center cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => dragControls.start(e)}
            >
                <div className={`w-12 h-1.5 rounded-full bg-slate-200`} />
            </div>

            <div className="h-full overflow-y-auto px-6 pb-40 no-scrollbar">
                {children}
            </div>
        </motion.div>
    );
};

export default DraggableBottomSheet;
