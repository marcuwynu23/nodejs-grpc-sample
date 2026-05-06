import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load the protobuf file
const PROTO_PATH = path.join(__dirname, 'service.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const protoDescriptor = grpc.loadPackageDefinition(packageDefinition) as any;

// Create clients
const userServiceClient = new protoDescriptor.services.UserService(
  'localhost:50051',
  grpc.credentials.createInsecure()
);

const productServiceClient = new protoDescriptor.services.ProductService(
  'localhost:50052',
  grpc.credentials.createInsecure()
);

// Test functions
async function testUserWithProducts() {
  console.log('\nTesting UserService -> ProductService communication...');
  
  try {
    const response = await new Promise<any>((resolve, reject) => {
      userServiceClient.getUserWithProducts({ user_id: '1' }, (err: any, response: any) => {
        if (err) {
          reject(err);
        } else {
          resolve(response);
        }
      });
    });
    
    console.log('✅ Success!');
    console.log('User:', response.user?.name);
    console.log('Products found:', response.products?.length || 0);
    response.products?.forEach((p: any) => console.log(`  - ${p.name}: $${p.price}`));
    return response;
  } catch (error: any) {
    console.error('❌ Error:', error.message);
    throw error;
  }
}

async function testProductWithUsers() {
  console.log('\nTesting ProductService -> UserService communication...');
  
  try {
    const response = await new Promise<any>((resolve, reject) => {
      productServiceClient.getProductWithUsers({ product_id: '1' }, (err: any, response: any) => {
        if (err) {
          reject(err);
        } else {
          resolve(response);
        }
      });
    });
    
    console.log('✅ Success!');
    console.log('Product:', response.product?.name);
    console.log('Users found:', response.users?.length || 0);
    response.users?.forEach((u: any) => console.log(`  - ${u.name} (${u.email})`));
    return response;
  } catch (error: any) {
    console.error('❌ Error:', error.message);
    throw error;
  }
}

async function runTests() {
  console.log('🧪 Testing Service-to-Service Communication\n');
  
  try {
    await testUserWithProducts();
    await testProductWithUsers();
    console.log('\n🎉 All tests passed! Service-to-service communication is working correctly.');
  } catch (error) {
    console.log('\n❌ Tests failed. Make sure both services are running:');
    console.log('  - Terminal 1: cd service1 && npm start');
    console.log('  - Terminal 2: cd service2 && npm start');
  }
}

// Always run tests when this file is executed
runTests();

export { testUserWithProducts, testProductWithUsers };
