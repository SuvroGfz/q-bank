import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="flex items-center gap-2 font-medium text-foreground">
        <BookOpen className="h-4 w-4 text-primary" />
        <span>QBank — Academic Question Bank & Step-by-Step Solutions</span>
      </div>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <Link to="/privacy" className="hover:text-primary hover:underline transition-colors">
          Privacy Policy
        </Link>
        <span aria-hidden="true">·</span>
        <Link to="/delete-account" className="hover:text-rose-500 hover:underline transition-colors">
          Delete Account
        </Link>
      </div>
    </div>
  );
};
