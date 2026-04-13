import React from 'react';
import { StepProps } from '../types';

export const StepIndicator: React.FC<StepProps> = ({ isActive, isCompleted, label, onClick, icon }) => {
  return (
    <div 
      onClick={onClick}
      className={`
        flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all duration-300 mb-2
        ${isActive ? 'bg-cinematic-700 border-l-4 border-cinematic-accent text-white' : 'text-gray-500 hover:text-gray-300 hover:bg-cinematic-800'}
        ${isCompleted && !isActive ? 'text-cinematic-accent' : ''}
      `}
    >
      <div className={`
        w-8 h-8 rounded-full flex items-center justify-center text-sm
        ${isActive ? 'bg-cinematic-accent text-black' : 'bg-cinematic-800'}
        ${isCompleted && !isActive ? 'bg-cinematic-900 text-cinematic-accent border border-cinematic-accent' : ''}
      `}>
        {isCompleted && !isActive ? '✓' : icon}
      </div>
      <span className="font-medium text-sm hidden md:block">{label}</span>
    </div>
  );
};