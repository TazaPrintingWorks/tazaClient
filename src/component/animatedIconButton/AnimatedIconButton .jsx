import "./AnimatedIconButton.css";

const AnimatedIconButton = ({
  children,
  tooltip,
  tooltipPosition = "top",
  className = "",
  ...props
}) => {
  return (
    <button
      className={`animated-icon-btn ${className}`}
      data-tooltip={tooltip}
      data-tooltip-pos={tooltipPosition}
      {...props}
    >
      {children}
    </button>
  );
};

export default AnimatedIconButton;
