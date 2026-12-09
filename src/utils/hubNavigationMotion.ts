import { ActiveSection } from '../components/Navbar';

const HUB_ENTER_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const HUB_EXIT_EASE: [number, number, number, number] = [0.4, 0, 1, 1];

export function getHubSectionRank(section: ActiveSection): number {
  switch (section) {
    case 'catalog':
      return 0;
    case 'leaderboard':
      return 1;
    case 'sub-forums':
      return 2;
    case 'architecture':
      return 3;
    case 'admin-dashboard':
      return 4;
    default:
      return 0;
  }
}

export function createHubSectionVariants(prefersReducedMotion: boolean) {
  return {
    enter: (dir: number) =>
      prefersReducedMotion
        ? { opacity: 0 }
        : {
            opacity: 0,
            x: dir * 32,
            scale: 0.99,
          },
    center: {
      opacity: 1,
      x: 0,
      scale: 1,
      transition: {
        duration: prefersReducedMotion ? 0.12 : 0.24,
        ease: HUB_ENTER_EASE,
      },
    },
    exit: (dir: number) =>
      prefersReducedMotion
        ? { opacity: 0, transition: { duration: 0.1 } }
        : {
            opacity: 0,
            x: dir * -26,
            scale: 0.99,
            transition: {
              duration: 0.15,
              ease: HUB_EXIT_EASE,
            },
          },
  };
}
