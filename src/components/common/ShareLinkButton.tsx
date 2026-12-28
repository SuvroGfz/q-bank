import React, { useState } from 'react';
import { Copy, Check, Share2 } from 'lucide-react';
import { Button } from '../ui/Button';

export interface ShareLinkButtonProps {
  /** Relative path such as "/subjects/hsc-physics-first-paper" or full URL */
  path: string;
  /** Title passed to the Web Share API */
  title?: string;
  /** Show text labels next to icons (useful in page headers) */
  showLabel?: boolean;
  /** Show an extra Share icon button if navigator.share is available */
  showShare?: boolean;
  className?: string;
}

/**
 * Reusable Copy Link (+ optional Share) button for Subjects, Chapters, Topics, and Questions.
 * Safely prevents parent <Link> navigation when rendered inside a card.
 */
export const ShareLinkButton: React.FC<ShareLinkButtonProps> = ({
  path,
  title = 'QBank',
  showLabel = false,
  showShare = false,
  className = '',
}) => {
  const [copied, setCopied] = useState(false);

  const fullUrl =
    path.startsWith('http://') || path.startsWith('https://')
      ? path
      : `${typeof window !== 'undefined' ? window.location.origin : ''}${path}`;

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures (e.g. insecure context)
    }
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof navigator === 'undefined' || !navigator.share) {
      await handleCopy(e);
      return;
    }
    try {
      await navigator.share({ title, url: fullUrl });
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <span className={`inline-flex items-center gap-1 no-print ${className}`}>
      <Button
        type="button"
        variant={showLabel ? 'outline' : 'ghost'}
        size="sm"
        onClick={handleCopy}
        className={
          showLabel
            ? 'gap-1.5 text-xs'
            : 'h-8 w-8 p-0 text-muted-foreground hover:text-primary hover:bg-primary/10'
        }
        title={copied ? 'Link copied!' : `Copy link to ${title}`}
        aria-label={`Copy link to ${title}`}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-500" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
        {showLabel && <span>{copied ? 'Copied!' : 'Copy Link'}</span>}
      </Button>
      {showShare && typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
        <Button
          type="button"
          variant={showLabel ? 'outline' : 'ghost'}
          size="sm"
          onClick={handleShare}
          className={
            showLabel
              ? 'gap-1.5 text-xs'
              : 'h-8 w-8 p-0 text-muted-foreground hover:text-primary hover:bg-primary/10'
          }
          title={`Share ${title}`}
          aria-label={`Share ${title}`}
        >
          <Share2 className="h-3.5 w-3.5" />
          {showLabel && <span className="hidden sm:inline">Share</span>}
        </Button>
      )}
    </span>
  );
};
