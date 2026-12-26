// Connects the toy to MIDI devices and music software on the visitor's computer, as its USB cable would.

/** Asks for permission, then calls onMessage(bytes) for what comes in. Returns send(bytes). */
export async function openMidi(onMessage) {
  const access = await navigator.requestMIDIAccess();
  const listen = () => {
    for (const input of access.inputs.values()) {
      input.onmidimessage = ({ data }) => onMessage(data);
    }
  };
  access.onstatechange = listen;
  listen();
  return (bytes) => {
    for (const output of access.outputs.values()) {
      output.send(bytes);
    }
  };
}
