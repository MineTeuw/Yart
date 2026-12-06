import { Plus } from "lucide-react";
import { faqs } from "@/lib/config";

export default function FAQ() {
  return (
    <div className="faq">
      {faqs.map((item, index) => (
        <details key={item.q} className="faq-item" open={index === 0}>
          <summary>
            <span className="faq-question">
              <span className="faq-index">0{index + 1}</span>
              {item.q}
            </span>
            <span className="faq-plus" aria-hidden="true">
              <Plus size={16} />
            </span>
          </summary>
          <p className="faq-answer">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
