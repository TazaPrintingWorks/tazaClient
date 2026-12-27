export default function CustomerModal() {
  return (
    <div className="modal">
      <div className="modal-content">
        <h2>Add Customer</h2>

        <input placeholder="Full Name" />
        <input placeholder="Email" />
        <input placeholder="Phone Number" />

        <select>
          <option>Advert</option>
          <option>Direct</option>
        </select>

        <button>Save Customer</button>
      </div>
    </div>
  );
}