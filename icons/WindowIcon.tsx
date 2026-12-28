export function WindowIcon({ size = 24, ...props }: React.SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
      <g transform="matrix(1.06 0 0 1.06 -0.72 -0.72)">
      <mask id="window-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
      <rect width="24" height="24" fill="#fff"/>
      <path d="M12 4v16M4.5 12h15" fill="none" stroke="#000" strokeWidth="1.8867924528301885" strokeLinecap="round" strokeLinejoin="round"/>
      </mask>
      <g mask="url(#window-cut)">
      <path d="M6 3.5h12a2 2 0 0 1 2 2v13a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-13a2 2 0 0 1 2 -2Z" fill="currentColor" stroke="currentColor" strokeWidth="1.8867924528301885" strokeLinecap="round" strokeLinejoin="round"/>
      </g>
      </g>
    </svg>
  );
}
