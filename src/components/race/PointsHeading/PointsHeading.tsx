/* A points column's header text: "Points" doesn't fit at 375px */
export const PointsHeading = () => (
  <>
    <abbr title="Points" className="no-underline sm:hidden">
      Pts
    </abbr>
    <span className="max-sm:hidden">Points</span>
  </>
);
