export function ZoomInIcon({ size = 24, ...props }: React.SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
      <g transform="matrix(1.06 0 0 1.06 -0.72 -0.72)">
      <mask id="zoom-in-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
      <rect width="24" height="24" fill="#fff"/>
      <path d="M11 8.5v5M8.5 11h5" fill="none" stroke="#000" strokeWidth="1.8867924528301885" strokeLinecap="round" strokeLinejoin="round"/>
      </mask>
      <g mask="url(#zoom-in-cut)">
      <path d="M4.5 11a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0Z" fill="currentColor" stroke="currentColor" strokeWidth="1.8867924528301885" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M16 16l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8867924528301885" strokeLinecap="round" strokeLinejoin="round"/>
      </g>
      </g>
    </svg>
  );
}
