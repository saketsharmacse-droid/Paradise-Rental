import { execSync } from 'child_process';
try {
  console.log(execSync('pip3 install pandas scikit-learn fastapi uvicorn').toString());
} catch (e) {
  console.log('Error:', e.message);
}
