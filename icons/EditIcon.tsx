export function EditIcon({ size = 24, ...props }: React.SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
      <g transform="matrix(1.11 0 0 1.11 -1.32 -1.32)">
      <mask id="edit-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
      <rect width="24" height="24" fill="#fff"/>
      <path d="M13.5 6.5l4 4" fill="none" stroke="#000" strokeWidth="1.8018018018018016" strokeLinecap="round" strokeLinejoin="round"/>
      </mask>
      <g mask="url(#edit-cut)">
      <path d="M15.5 4.5a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L9 19l-5 1 1-5Z" fill="currentColor" stroke="currentColor" strokeWidth="1.8018018018018016" strokeLinecap="round" strokeLinejoin="round"/>
      </g>
      </g>
    </svg>
  );
}
