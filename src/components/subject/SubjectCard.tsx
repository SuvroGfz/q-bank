import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, Lock, Globe } from 'lucide-react';
import { Card, CardContent } from '../ui/Card';
import { ShareLinkButton } from '../common/ShareLinkButton';
import { useAuth } from '../../contexts/AuthContext';
import type { SubjectMeta } from '../../types';

export interface SubjectCardProps {
  subject: SubjectMeta;
}

export const SubjectCard: React.FC<SubjectCardProps> = ({ subject }) => {
  const { isAdmin } = useAuth();
  const isPublic = subject.access_mode === 'public';

  return (
    <Link to={`/subjects/${subject.slug}`} className="block group h-full">
      <Card className="h-full flex flex-col justify-between hover:shadow-lg hover:border-primary/50 hover:-translate-y-1 transition-all duration-300">
        <CardContent className="p-6 pt-6 space-y-4 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-secondary/15 text-3xl ring-1 ring-primary/20 shadow-sm group-hover:scale-105 transition-transform">
              {subject.icon}
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                <Layers className="h-3 w-3" />
                <span>{subject.chapterCount} {subject.chapterCount === 1 ? 'Chapter' : 'Chapters'}</span>
              </div>
              {isAdmin && subject.access_mode && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                    isPublic
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25'
                  }`}
                >
                  {isPublic ? <Globe className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
                  {isPublic ? 'Public' : 'Restricted'}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
              {subject.name}
            </h3>
            <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
              {subject.description}
            </p>
          </div>
        </CardContent>

        <div className="px-6 py-4 border-t border-border/70 bg-muted/20 flex items-center justify-between text-xs font-medium text-muted-foreground rounded-b-xl">
          <ShareLinkButton path={`/subjects/${subject.slug}`} title={subject.name} />
          <span className="inline-flex items-center gap-1 text-primary font-semibold group-hover:translate-x-0.5 transition-transform">
            Explore
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </Card>
    </Link>
  );
};
