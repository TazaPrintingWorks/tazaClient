import "./DeveloperAttribution.css";

export default function DeveloperAttribution({ className = "", inline = false }) {
  const Tag = inline ? "span" : "div";
  return (
    <Tag
      className={`ita-dev-attribution${inline ? " ita-dev-attribution--inline" : ""}${className ? ` ${className}` : ""}`}
    >
      Developed by{" "}
      <a
        href="https://mulutilacodecomp.vercel.app/"
        target="_blank"
        rel="noopener noreferrer"
        className="ita-dev-attribution__link"
      >
        MT-Technology
      </a>
    </Tag>
  );
}
