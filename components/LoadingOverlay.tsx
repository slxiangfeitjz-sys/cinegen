import React from 'react';

interface LoadingOverlayProps {
  message?: string;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ message = "正在施展生成魔法..." }) => {
  return (
    <div className="flex flex-col items-center justify-center py-20 animate-pulse">
      <div className="w-16 h-16 border-4 border-cinematic-accent border-t-transparent rounded-full animate-spin mb-6"></div>
      <p className="text-cinematic-accent text-lg font-mono tracking-widest">{message}</p>
    </div>
  );
};