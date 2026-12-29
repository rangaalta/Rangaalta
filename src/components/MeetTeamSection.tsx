import { useEffect, useState } from 'react';
import { fetchActiveTeamMembers, STARTER_TEAM_MEMBERS } from '../firebase/team';
import { TeamMember } from '../types';

interface TeamPortraitProps {
  name: string;
  photoUrl?: string;
  className?: string;
  initialSizeClass?: string;
}

export function TeamPortrait({
  name,
  photoUrl,
  className = '',
  initialSizeClass = 'text-6xl sm:text-7xl',
}: TeamPortraitProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photoUrl]);

  const initial = (name.trim().charAt(0) || 'R').toUpperCase();
  const showImage = Boolean(photoUrl && photoUrl.trim() && !failed);

  return (
    <div
      className={`relative aspect-[3/4] w-full overflow-hidden bg-[#F4EFE6] border border-[#E6DDD0] ${className}`}
    >
      {showImage ? (
        <img
          src={photoUrl!.trim()}
          alt={name.trim() || 'Team member'}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <div
          aria-hidden="true"
          className="w-full h-full flex items-center justify-center bg-gradient-to-b from-[#F4EFE6] via-[#EFE7D9] to-[#E9DFCE]"
        >
          <span
            className={`font-display font-semibold text-[#8F1D21]/85 select-none leading-none ${initialSizeClass}`}
          >
            {initial}
          </span>
        </div>
      )}
    </div>
  );
}

export function MeetTeamSection() {
  const [members, setMembers] = useState<TeamMember[]>(STARTER_TEAM_MEMBERS);

  useEffect(() => {
    let active = true;
    fetchActiveTeamMembers().then((list) => {
      if (!active) return;
      if (list.length > 0) {
        setMembers(list);
      } else {
        setMembers(STARTER_TEAM_MEMBERS);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (members.length === 0) return null;

  const gridClass =
    members.length === 1
      ? 'max-w-xs mx-auto grid grid-cols-1 gap-8'
      : members.length === 2
        ? 'max-w-2xl mx-auto grid grid-cols-2 gap-5 sm:gap-8'
        : 'grid grid-cols-2 md:grid-cols-3 gap-5 sm:gap-8';

  return (
    <section
      aria-labelledby="meet-our-team-heading"
      className="max-w-6xl mx-auto px-4 sm:px-6 py-16 border-t border-[#E6DDD0]"
    >
      <div className="max-w-2xl mx-auto text-center space-y-2 mb-10 sm:mb-12">
        <p className="text-xs text-[#8F1D21] font-medium">Nabadwip Studio</p>
        <h2
          id="meet-our-team-heading"
          className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916] text-balance"
        >
          Meet Our Team
        </h2>
      </div>

      <div className={gridClass}>
        {members.map((member) => (
          <article key={member.id} className="text-center flex flex-col items-center">
            <TeamPortrait name={member.name} photoUrl={member.photoUrl} />
            <div className="mt-4 space-y-0.5 px-1">
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#1F1916] leading-snug">
                {member.name}
              </h3>
              <p className="text-xs sm:text-sm text-[#66594F]">{member.role}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
