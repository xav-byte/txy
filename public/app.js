import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// --- Three.js Background Logic --- //
const canvasContainer = document.getElementById('canvas-container');

// Scene Setup
const scene = new THREE.Scene();

// Camera Setup
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.z = 15;

// Renderer Setup
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
canvasContainer.appendChild(renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(ambientLight);

const pointLight1 = new THREE.PointLight(0x99F7AB, 1.5, 50); // Accent 1
pointLight1.position.set(10, 10, 10);
scene.add(pointLight1);

const pointLight2 = new THREE.PointLight(0x5AFAED, 1.5, 50); // Accent 2
pointLight2.position.set(-10, -10, 10);
scene.add(pointLight2);

const directionalLight = new THREE.DirectionalLight(0xFFCC00, 1); // Primary Yellow
directionalLight.position.set(0, 5, 5);
scene.add(directionalLight);

// Array to hold all floating objects for animation
const floatingObjects = [];

// Helper to create basic geometric primitives if no models exist
function createMockPrimitves() {
  const materials = [
    new THREE.MeshStandardMaterial({ color: 0xFFCC00, roughness: 0.2 }),
    new THREE.MeshStandardMaterial({ color: 0x99F7AB, roughness: 0.2 }),
    new THREE.MeshStandardMaterial({ color: 0x5AFAED, roughness: 0.2 })
  ];

  const geometries = [
    new THREE.SphereGeometry(1, 32, 32),
    new THREE.ConeGeometry(1, 2, 32),
    new THREE.TorusGeometry(0.8, 0.3, 16, 50),
    new THREE.BoxGeometry(1.5, 1.5, 1.5)
  ];

  for (let i = 0; i < 15; i++) {
    const geo = geometries[Math.floor(Math.random() * geometries.length)];
    const mat = materials[Math.floor(Math.random() * materials.length)];
    const mesh = new THREE.Mesh(geo, mat);

    // Random positioning spread out
    mesh.position.set(
      (Math.random() - 0.5) * 30,
      (Math.random() - 0.5) * 30,
      (Math.random() - 0.5) * 20 - 5
    );

    // Random rotations
    mesh.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI
    );

    // Store rotation speeds
    mesh.userData = {
      rotX: (Math.random() - 0.5) * 0.02,
      rotY: (Math.random() - 0.5) * 0.02,
      floatSpeed: (Math.random() - 0.5) * 0.01,
      baseY: mesh.position.y,
      timeOffset: Math.random() * Math.PI * 2
    };

    scene.add(mesh);
    floatingObjects.push(mesh);
  }
}

// Load custom models from the backend
async function loadCustomModels() {
  try {
    const res = await fetch('/api/models');
    if (!res.ok) throw new Error('Failed to fetch models list');

    const data = await res.json();
    if (data.models && data.models.length > 0) {
      const loader = new GLTFLoader();

      // Load a random selection of the available models to float around
      for (let i = 0; i < 10; i++) {
        const randomModel = data.models[Math.floor(Math.random() * data.models.length)];
        loader.load(
          `/assets/3d/${randomModel}`,
          (gltf) => {
            const model = gltf.scene;

            // Random scaling - assuming models might be varying sizes, scale them down
            model.scale.setScalar(0.5 + Math.random() * 1.5);

            model.position.set(
              (Math.random() - 0.5) * 30,
              (Math.random() - 0.5) * 30,
              (Math.random() - 0.5) * 20 - 5
            );

            model.rotation.set(
              Math.random() * Math.PI,
              Math.random() * Math.PI,
              Math.random() * Math.PI
            );

            // Tweak materials for better look in our lit scene
            model.traverse((child) => {
              if (child.isMesh) {
                child.material.envMapIntensity = 2;
                child.material.needsUpdate = true;
              }
            });

            model.userData = {
              rotX: (Math.random() - 0.5) * 0.02,
              rotY: (Math.random() - 0.5) * 0.02,
              floatSpeed: (Math.random() - 0.5) * 0.01,
              baseY: model.position.y,
              timeOffset: Math.random() * Math.PI * 2
            };

            scene.add(model);
            floatingObjects.push(model);
          },
          undefined,
          (error) => console.error('Error loading model:', error)
        );
      }
    } else {
      // Fallback to primitives if no custom models
      createMockPrimitves();
    }
  } catch (err) {
    console.error('Error in loadCustomModels:', err);
    createMockPrimitves(); // Fallback
  }
}

// Initial Call
loadCustomModels();

// Animation Loop
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const time = clock.getElapsedTime();

  floatingObjects.forEach((obj) => {
    // Rotate
    obj.rotation.x += obj.userData.rotX;
    obj.rotation.y += obj.userData.rotY;

    // Float Up/Down
    obj.position.y = obj.userData.baseY + Math.sin(time + obj.userData.timeOffset) * 1.5;
  });

  renderer.render(scene, camera);
}
animate();

// Handle Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});


// --- Form & Dropzone Logic --- //

const dropArea = document.getElementById('fileDropArea');
const fileInput = document.getElementById('fileElem');
const browseBtn = document.getElementById('browse-btn');
const fileNameDisplay = document.getElementById('file-name');
const form = document.getElementById('quote-form');
const formMessage = document.getElementById('form-message');

if (dropArea && form) {
  let currentFile = null;

  // Prevent default drag behaviors
['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
  dropArea.addEventListener(eventName, preventDefaults, false);
  document.body.addEventListener(eventName, preventDefaults, false);
});

function preventDefaults(e) {
  e.preventDefault();
  e.stopPropagation();
}

// Highlight drop area
  ['dragenter', 'dragover'].forEach(eventName => {
    dropArea.addEventListener(eventName, highlight, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropArea.addEventListener(eventName, unhighlight, false);
  });

  function highlight(e) {
    dropArea.classList.add('highlight-drop');
  }

  function unhighlight(e) {
    dropArea.classList.remove('highlight-drop');
  }

  // Handle dropped files
  dropArea.addEventListener('drop', handleDrop, false);

  function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    handleFiles(files);
  }

  // Handle Browse Button
  browseBtn.addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', function () {
    handleFiles(this.files);
  });

  function handleFiles(files) {
    if (files.length > 0) {
      const file = files[0];
      const sizeInMB = file.size / (1024 * 1024);

      if (sizeInMB > 35) {
        alert('File exceeds 35MB limit. Please provide a Google Drive/Dropbox link in the textbox instead.');
        currentFile = null;
        fileNameDisplay.style.display = 'none';
        fileInput.value = '';
      } else {
        currentFile = file;
        fileNameDisplay.style.display = 'block';
        fileNameDisplay.textContent = 'Selected: ' + currentFile.name + ' (' + sizeInMB.toFixed(1) + ' MB)';
      }
    }
  }

  // Form Submission
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const fileLink = document.getElementById('fileLink').value;

    if (!currentFile && !fileLink.trim()) {
      alert('Please upload a file OR provide a file link before submitting.');
      return;
    }

    const formData = new FormData(form);
    if (currentFile) {
      formData.append('file', currentFile);
    }
    if (fileLink.trim()) {
      formData.append('fileLink', fileLink.trim());
    }

    const submitBtn = form.querySelector('.submit-btn');
    submitBtn.textContent = 'SUBMITTING...';
    submitBtn.disabled = true;
    formMessage.classList.add('hidden');

    try {
      const res = await fetch('/api/quote', {
        method: 'POST',
        body: formData
      });

      const data = await res.json();

      if (res.ok) {
        formMessage.textContent = 'Awesome! Your quote request was sent. We will email you shortly.';
        formMessage.className = 'message success';
        form.reset();
        currentFile = null;
        fileNameDisplay.style.display = 'none';
      } else {
        throw new Error(data.error || 'Server error');
      }
    } catch (err) {
      formMessage.textContent = 'Error: ' + err.message;
      formMessage.className = 'message error';
    } finally {
      submitBtn.textContent = 'GET QUOTE / SUBMIT';
      submitBtn.disabled = false;
    }
  });
}

// --- Contact Form Logic --- //
const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const contactName = document.getElementById('contactName').value;
      const contactEmail = document.getElementById('contactEmail').value;
      const contactMessage = document.getElementById('contactMessage').value;
      const contactFileField = document.getElementById('contactFile');
      const contactSubmitBtn = document.getElementById('contactSubmitBtn');
      const contactFormMsg = document.getElementById('contact-form-message');

      // File validation
      if (contactFileField.files[0]) {
        const fileSizeMB = contactFileField.files[0].size / (1024 * 1024);
        if (fileSizeMB > 35) {
          alert("The attached file exceeds the 35MB limit. Please upload a smaller file or send a link in the message.");
          return;
        }
      }

      contactSubmitBtn.textContent = 'SENDING...';
      contactSubmitBtn.disabled = true;
      contactFormMsg.classList.add('hidden');

      const formData = new FormData();
      formData.append('name', contactName);
      formData.append('email', contactEmail);
      formData.append('message', contactMessage);
      if (contactFileField.files[0]) {
        formData.append('file', contactFileField.files[0]);
      }

      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          body: formData
        });
        const data = await res.json();

        if (res.ok) {
          contactFormMsg.textContent = 'Message sent successfully! We will get back to you soon.';
          contactFormMsg.className = 'message success';
          contactForm.reset();
        } else {
          throw new Error(data.error || 'Server error');
        }
      } catch (err) {
        contactFormMsg.textContent = 'Error: ' + err.message;
        contactFormMsg.className = 'message error';
      } finally {
        contactSubmitBtn.textContent = 'Send Message';
        contactSubmitBtn.disabled = false;
      }
    });
  }
