import { execSync } from 'child_process';
try {
  console.log(execSync('python3 -m pip install pandas scikit-learn fastapi uvicorn').toString());
} catch (e) {
  console.log('Error:', e.message);
}
