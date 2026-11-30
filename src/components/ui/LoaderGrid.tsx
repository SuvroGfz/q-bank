import React from 'react';

const LoaderGrid: React.FC = () => {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="loader-grid relative w-[2.5em] h-[2.5em] rotate-[165deg]">
        <span className="beforeEl" />
        <span className="afterEl" />
      </div>
    </div>
  );
};

export default LoaderGrid;
